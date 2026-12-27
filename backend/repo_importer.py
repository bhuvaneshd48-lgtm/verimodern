"""
VeriModern GitHub Repository Modernization & Graph Planner (backend/repo_importer.py).

Hardened for:
  - SSRF-safe GitHub URL parsing (github.com only; /tree/<ref>, /blob/<ref>/<file>, @ref, .git)
  - Automatic default_branch resolution (supports main, master, custom branches)
  - Single-archive zipball fetch with bounded retry (502/503/504) and clear 403/404/429 messages
  - Zip-slip, drive-letter, symlink, and zip-bomb resource caps
  - UTF-8 / latin-1 / cp1252 decoding, BOM stripping, CRLF->LF normalization, binary skipping
  - Single-source-of-truth triage via parser/c_analyzer.py (MANUAL_STUB_REQUIRED for I/O or non-scalar/struct pointers)
"""

from __future__ import annotations

import io
import json
import re
import time
import urllib.error
import urllib.parse
import urllib.request
import zipfile
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from backend.signing import build_and_sign_manifest, sha256_hex
from parser import analyze_c_module

ROOT_DIR = Path(__file__).resolve().parent.parent
SAMPLES_DIR = ROOT_DIR / "samples"

MAX_C_FILES = 50
MAX_FILE_BYTES = 2 * 1024 * 1024       # 2 MB per file
MAX_ARCHIVE_BYTES = 25 * 1024 * 1024   # 25 MB download cap
MAX_UNPACKED_BYTES = 50 * 1024 * 1024  # 50 MB unpacked cap
DEFAULT_CONCURRENCY = 3

OWNER_REPO_SHORTHAND_RE = re.compile(
    r"^([A-Za-z0-9_.-]+)/([A-Za-z0-9_.-]+?)(?:\.git)?(?:@([A-Za-z0-9_./-]+))?/?$"
)
LOCAL_INCLUDE_RE = re.compile(r'^\s*#\s*include\s+"([^"]+)"', re.MULTILINE)


class RepoImportError(RuntimeError):
    def __init__(self, message: str, *, status_code: int = 400) -> None:
        super().__init__(message)
        self.status_code = status_code


def parse_github_url(raw_url: str, explicit_ref: str | None = None) -> tuple[str, str, str | None]:
    """
    Parse public GitHub URL or owner/repo[@ref] into (owner, repo, ref_or_none).
    Enforces strict SSRF allowlist (only github.com).
    """
    cleaned = (raw_url or "").strip()
    if not cleaned:
        raise RepoImportError("Please enter a GitHub repository URL or owner/repo.", status_code=400)

    if "://" in cleaned:
        parsed = urllib.parse.urlparse(cleaned)
        host = (parsed.hostname or "").lower()
        if parsed.scheme not in {"http", "https"} or host not in {"github.com", "www.github.com"}:
            raise RepoImportError(
                f"Only public github.com repositories are allowed (got host '{host or 'invalid'}').",
                status_code=400,
            )
        path_parts = [p for p in parsed.path.split("/") if p]
        if len(path_parts) < 2:
            raise RepoImportError("Invalid GitHub URL. Expected https://github.com/<owner>/<repo>.", status_code=400)
        owner = path_parts[0]
        repo = path_parts[1].removesuffix(".git")
        url_ref: str | None = None
        if len(path_parts) >= 4 and path_parts[2] in {"tree", "blob"}:
            # Support branch/tag names with slashes (e.g. /tree/release/v1.2)
            url_ref = "/".join(path_parts[3:])
            if path_parts[2] == "blob" and "." in path_parts[-1] and len(path_parts) >= 5:
                # /blob/<ref>/<file> -> take <ref>
                url_ref = path_parts[3]
        ref = (explicit_ref or url_ref or "").strip() or None
        return owner, repo, ref

    m = OWNER_REPO_SHORTHAND_RE.match(cleaned)
    if not m:
        raise RepoImportError(
            "Invalid GitHub repository URL. Use 'https://github.com/<owner>/<repo>' or '<owner>/<repo>'.",
            status_code=400,
        )
    owner, repo, at_ref = m.groups()
    ref = (explicit_ref or at_ref or "").strip() or None
    return owner, repo, ref


def _decode_source_bytes(raw: bytes) -> str | None:
    """Skip binary blobs; decode UTF-8 with latin-1/cp1252 fallback, strip BOM, normalize CRLF->LF."""
    if b"\x00" in raw:
        return None
    for enc in ("utf-8", "cp1252", "latin-1"):
        try:
            text = raw.decode(enc)
            break
        except UnicodeDecodeError:
            continue
    else:
        text = raw.decode("utf-8", errors="replace")
    return text.lstrip("\ufeff").replace("\r\n", "\n").replace("\r", "\n")


def _safe_rel_path(member_name: str, strip_top_dir: bool = True) -> str | None:
    normalized = member_name.replace("\\", "/").lstrip("/")
    if not normalized or ":" in normalized:
        return None
    parts = normalized.split("/")
    if ".." in parts:
        return None
    if strip_top_dir and len(parts) > 1:
        parts = parts[1:]
    rel = "/".join(parts)
    if not rel or ".." in rel.split("/") or rel.startswith("/"):
        return None
    if any(p in {".git", "node_modules", "__pycache__", "dist", "build"} for p in rel.split("/")):
        return None
    return rel


def extract_repo_zip_safely(zip_bytes: bytes, *, strip_top_dir: bool = True) -> dict[str, Any]:
    """Unpack zip bytes in memory with zip-slip, symlink, binary, and zip-bomb protections."""
    if len(zip_bytes) > MAX_ARCHIVE_BYTES:
        raise RepoImportError("Repository archive exceeds 25 MB download limit.", status_code=413)

    c_files: dict[str, str] = {}
    h_files: dict[str, str] = {}
    other_files: dict[str, bytes] = {}
    total_unpacked = 0
    capped_notice: str | None = None

    with zipfile.ZipFile(io.BytesIO(zip_bytes), "r") as zf:
        for info in zf.infolist():
            if info.is_dir():
                continue
            # Reject symlinks (POSIX mode 0120000)
            if (info.external_attr >> 16) & 0o170000 == 0o120000:
                continue
            if info.file_size > MAX_FILE_BYTES:
                capped_notice = "Some files exceeded 2 MB per-file cap and were skipped."
                continue
            if total_unpacked + info.file_size > MAX_UNPACKED_BYTES:
                capped_notice = "Archive reached 50 MB unpacked cap; remaining files were skipped."
                break
            rel = _safe_rel_path(info.filename, strip_top_dir=strip_top_dir)
            if not rel:
                continue

            data = zf.read(info)
            total_unpacked += len(data)
            suffix = Path(rel).suffix.lower()

            if suffix == ".c":
                if len(c_files) + len(h_files) >= MAX_C_FILES:
                    capped_notice = f"Reached {MAX_C_FILES} C/H file cap; remaining files skipped."
                    continue
                decoded = _decode_source_bytes(data)
                if decoded is not None:
                    c_files[rel] = decoded
            elif suffix == ".h":
                if len(c_files) + len(h_files) >= MAX_C_FILES:
                    capped_notice = f"Reached {MAX_C_FILES} C/H file cap; remaining files skipped."
                    continue
                decoded = _decode_source_bytes(data)
                if decoded is not None:
                    h_files[rel] = decoded
            else:
                if len(other_files) < 100:
                    other_files[rel] = data

    return {
        "c_files": c_files,
        "h_files": h_files,
        "other_files": other_files,
        "partial_cap_notice": capped_notice,
    }


def _rate_limit_message(headers: Any, code: int) -> str:
    reset_ts = headers.get("X-RateLimit-Reset") if headers else None
    reset_hint = ""
    if reset_ts and str(reset_ts).isdigit():
        dt = datetime.fromtimestamp(int(reset_ts), tz=timezone.utc).strftime("%H:%M:%S UTC")
        reset_hint = f" Rate limit resets at {dt}."
    return (
        f"GitHub rate limit / access denied (HTTP {code}).{reset_hint} "
        "Provide an in-session GITHUB_TOKEN or click 'Load Demo Multi-File Repo'."
    )


def _urlopen_with_retry(req: urllib.request.Request, timeout: int = 20) -> bytes:
    last_exc: Exception | None = None
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return resp.read(MAX_ARCHIVE_BYTES + 1)
        except urllib.error.HTTPError as exc:
            if exc.code in {502, 503, 504} and attempt < 2:
                last_exc = exc
                time.sleep(0.4 * (2 ** attempt))
                continue
            raise
        except urllib.error.URLError as exc:
            if attempt < 2:
                last_exc = exc
                time.sleep(0.4 * (2 ** attempt))
                continue
            raise
    raise RepoImportError(f"Network error reaching GitHub: {last_exc}", status_code=502)


def resolve_default_branch(owner: str, repo: str, github_token: str | None = None) -> str:
    """Resolve actual default_branch (e.g. main vs master) via GitHub REST API."""
    url = f"https://api.github.com/repos/{owner}/{repo}"
    headers = {"User-Agent": "VeriModern-RepoModernizer/1.0", "Accept": "application/vnd.github+json"}
    if github_token and github_token.strip():
        headers["Authorization"] = f"Bearer {github_token.strip()}"
    req = urllib.request.Request(url, headers=headers)
    try:
        raw = _urlopen_with_retry(req, timeout=10)
        info = json.loads(raw.decode("utf-8", errors="replace"))
        return str(info.get("default_branch") or "HEAD")
    except urllib.error.HTTPError as exc:
        if exc.code == 404:
            raise RepoImportError(
                f"Repository '{owner}/{repo}' not found or is private (HTTP 404).",
                status_code=404,
            ) from exc
        if exc.code in {403, 429}:
            # Fall back to HEAD archive if metadata API is rate-limited
            return "HEAD"
        return "HEAD"
    except Exception:
        return "HEAD"


def fetch_github_archive(
    owner: str,
    repo: str,
    ref: str,
    github_token: str | None = None,
) -> bytes:
    """Fetch public GitHub repository as a single zipball archive."""
    encoded_ref = urllib.parse.quote(ref, safe="/")
    url = f"https://github.com/{owner}/{repo}/archive/{encoded_ref}.zip"
    headers = {"User-Agent": "VeriModern-RepoModernizer/1.0"}
    if github_token and github_token.strip():
        headers["Authorization"] = f"Bearer {github_token.strip()}"
    req = urllib.request.Request(url, headers=headers)
    try:
        return _urlopen_with_retry(req, timeout=20)
    except urllib.error.HTTPError as exc:
        if exc.code == 404:
            raise RepoImportError(
                f"Repository '{owner}/{repo}' (ref '{ref}') not found or is private (HTTP 404).",
                status_code=404,
            ) from exc
        if exc.code in {403, 429}:
            raise RepoImportError(_rate_limit_message(exc.headers, exc.code), status_code=exc.code) from exc
        raise RepoImportError(f"GitHub download failed (HTTP {exc.code}).", status_code=502) from exc
    except urllib.error.URLError as exc:
        raise RepoImportError(
            f"Could not reach GitHub ({exc.reason}). Use 'Load Demo Multi-File Repo' offline.",
            status_code=502,
        ) from exc


def tarjan_scc(nodes: list[str], edges: dict[str, list[str]]) -> list[list[str]]:
    """Compute Strongly Connected Components (cycles) in bottom-up topological order."""
    index = 0
    indices: dict[str, int] = {}
    lowlink: dict[str, int] = {}
    stack: list[str] = []
    on_stack: set[str] = set()
    sccs: list[list[str]] = []

    def strongconnect(v: str) -> None:
        nonlocal index
        indices[v] = index
        lowlink[v] = index
        index += 1
        stack.append(v)
        on_stack.add(v)

        for w in edges.get(v, []):
            if w not in indices:
                strongconnect(w)
                lowlink[v] = min(lowlink[v], lowlink[w])
            elif w in on_stack:
                lowlink[v] = min(lowlink[v], indices[w])

        if lowlink[v] == indices[v]:
            comp: list[str] = []
            while True:
                w = stack.pop()
                on_stack.remove(w)
                comp.append(w)
                if w == v:
                    break
            sccs.append(sorted(comp))

    for n in sorted(nodes):
        if n not in indices:
            strongconnect(n)
    return sccs


def build_dependency_plan(c_files: dict[str, str]) -> dict[str, Any]:
    """Build file-level include/call dependency graph, SCCs, and bottom-up migration order."""
    func_to_file: dict[str, str] = {}
    analyses: dict[str, Any] = {}

    for path, code in sorted(c_files.items()):
        a = analyze_c_module(code, module_name=Path(path).name)
        analyses[path] = a
        for fn in a.functions:
            func_to_file[fn.name] = path

    edges: dict[str, list[str]] = {p: [] for p in c_files}
    for path, code in sorted(c_files.items()):
        deps: set[str] = set()
        for inc in LOCAL_INCLUDE_RE.findall(code):
            stem = Path(inc).stem
            for cand in c_files:
                if cand != path and Path(cand).stem == stem:
                    deps.add(cand)
        for fn_name, owner_file in func_to_file.items():
            if owner_file != path and re.search(rf"\b{re.escape(fn_name)}\s*\(", code):
                deps.add(owner_file)
        edges[path] = sorted(deps)

    sccs = tarjan_scc(list(c_files.keys()), edges)
    bottom_up_order = [item for comp in sccs for item in comp]
    cycles = [comp for comp in sccs if len(comp) > 1]

    return {
        "analyses": analyses,
        "edges": edges,
        "sccs": sccs,
        "cycles": cycles,
        "bottom_up_order": bottom_up_order,
    }


def _process_single_file(path: str, code: str, analysis: Any) -> dict[str, Any]:
    """
    Single-source-of-truth triage using parser/c_analyzer.py.
    Flags MANUAL_STUB_REQUIRED if ANY function has side-effecting I/O OR non-scalar/struct pointer signatures.
    """
    scrubbed = [s.to_dict() for s in analysis.scrubbed_secrets]
    io_effects = [se.call for fn in analysis.functions for se in fn.side_effects]
    non_scalar_fns = [fn.name for fn in analysis.functions if not fn.is_scalar_supported]

    if analysis.status == "MANUAL_STUB_REQUIRED" or io_effects or non_scalar_fns:
        reasons: list[str] = []
        if io_effects:
            reasons.append(f"side-effecting I/O ({', '.join(dict.fromkeys(io_effects))})")
        if non_scalar_fns:
            reasons.append("non-scalar / struct pointer signature")
        reason_str = " and ".join(reasons) or "unsupported C constructs"

        fn = analysis.functions[0] if analysis.functions else None
        stub_py = (
            f"# QUARANTINED — NOT TESTED (MANUAL STUB REQUIRED)\n"
            f"# Reason: {reason_str}\n\n"
            f"def {fn.name if fn else Path(path).stem}(*args, **kwargs):\n"
            f'    raise NotImplementedError("MANUAL STUB REQUIRED: {reason_str}")\n'
        )
        return {
            "path": path,
            "status": "MANUAL_STUB_REQUIRED",
            "scrubbed_secrets": scrubbed,
            "c_code": analysis.scrubbed_c_code,
            "python_code": stub_py,
            "is_stub": True,
            "pass_count": 0,
            "total_tests": 0,
            "gcov_pct": 0.0,
            "note": f"Quarantined: {reason_str}.",
        }

    fn_names = [f.name for f in analysis.functions]
    py_stub = (
        f"# Modernized module for {path} (unverified fallback — run oracle to verify)\n"
        f"# Functions: {', '.join(fn_names) if fn_names else 'none'}\n"
        f"from sandbox.c_runtime_helpers import c_div, c_mod, c_round, int32, uint32\n\n"
    )
    for fn in analysis.functions:
        params_sig = ", ".join(
            f"{p.name}: {'float' if p.c_type in {'double', 'float'} else 'int'}" for p in fn.parameters
        )
        ret_t = "float" if fn.return_type in {"double", "float"} else "int"
        py_stub += f"def {fn.name}({params_sig}) -> {ret_t}:\n    # Pending differential oracle verification\n    pass\n\n"

    return {
        "path": path,
        "status": "UNVERIFIED_FALLBACK",
        "scrubbed_secrets": scrubbed,
        "c_code": analysis.scrubbed_c_code,
        "python_code": py_stub,
        "is_stub": False,
        "pass_count": 0,
        "total_tests": 0,
        "gcov_pct": 0.0,
        "note": "Eligible pure C file; run live Gemini + gcc oracle to promote to VERIFIED_PARITY.",
    }


def load_demo_github_repo() -> dict[str, Any]:
    """Offline/demo fallback multi-file repository."""
    c_files: dict[str, str] = {}
    for name in ("tax_payroll.c", "ledger_modulo.c", "legacy_io_audit.c"):
        p = SAMPLES_DIR / name
        if p.exists():
            c_files[f"src/{name}"] = p.read_text(encoding="utf-8")
    h_files = {
        "include/payroll_common.h": "int tax(int monthly, int adj);\nint compute_bucket_checksum(int delta_amount, int num_buckets);\n"
    }
    other_files = {
        "README.md": b"# Legacy Payroll Demo Repo\nContains tax_payroll.c, ledger_modulo.c, and legacy_io_audit.c.\n",
        "Makefile": b"all:\n\tgcc -O0 --coverage src/*.c -lm\n",
    }
    return {
        "repo_name": "strawhats/legacy-payroll-demo",
        "ref": "main",
        "c_files": c_files,
        "h_files": h_files,
        "other_files": other_files,
        "partial_cap_notice": None,
    }


def modernize_github_repo(
    *,
    github_url: str = "",
    ref: str | None = None,
    use_demo_fallback: bool = False,
    concurrency: int = DEFAULT_CONCURRENCY,
    github_token: str | None = None,
) -> dict[str, Any]:
    """Ingest, triage, order bottom-up, and batch-process a public GitHub C repository."""
    started = time.perf_counter()
    if use_demo_fallback or not github_url.strip():
        bundle = load_demo_github_repo()
        repo_name = bundle["repo_name"]
        used_ref = bundle["ref"]
        source_mode = "demo_fallback"
    else:
        owner, repo, parsed_ref = parse_github_url(github_url, explicit_ref=ref)
        used_ref = parsed_ref or resolve_default_branch(owner, repo, github_token=github_token)
        zip_bytes = fetch_github_archive(owner, repo, used_ref, github_token=github_token)
        bundle = extract_repo_zip_safely(zip_bytes, strip_top_dir=True)
        repo_name = f"{owner}/{repo}"
        source_mode = "github_live"

    c_files: dict[str, str] = bundle["c_files"]
    h_files: dict[str, str] = bundle["h_files"]
    other_files: dict[str, bytes] = bundle["other_files"]

    if not c_files:
        raise RepoImportError(
            f"No .c source files were found in '{repo_name}' (ref '{used_ref}').",
            status_code=422,
        )

    plan = build_dependency_plan(c_files)
    ordered_paths: list[str] = plan["bottom_up_order"]
    analyses = plan["analyses"]

    file_records_map: dict[str, dict[str, Any]] = {}
    with ThreadPoolExecutor(max_workers=max(1, min(4, concurrency))) as pool:
        futs = {
            pool.submit(_process_single_file, p, c_files[p], analyses[p]): p
            for p in ordered_paths
        }
        for fut in as_completed(futs):
            rec = fut.result()
            file_records_map[rec["path"]] = rec

    ordered_records = [file_records_map[p] for p in ordered_paths]
    preserved_assets = [
        {"path": p, "status": "COPIED_AS_IS", "bytes": len(other_files[p])}
        for p in sorted(other_files.keys())
    ]

    return {
        "repo_name": repo_name,
        "ref": used_ref,
        "source_mode": source_mode,
        "concurrency": concurrency,
        "partial_cap_notice": bundle.get("partial_cap_notice"),
        "latency_ms": round((time.perf_counter() - started) * 1000),
        "dependency_graph": {
            "edges": plan["edges"],
            "sccs": plan["sccs"],
            "cycles": plan["cycles"],
            "bottom_up_order": ordered_paths,
        },
        "files": ordered_records,
        "headers": sorted(h_files.keys()),
        "preserved_assets": preserved_assets,
        "summary": {
            "total_c_files": len(ordered_records),
            "total_headers": len(h_files),
            "total_preserved_assets": len(preserved_assets),
            "manual_stubs": sum(1 for r in ordered_records if r["status"] == "MANUAL_STUB_REQUIRED"),
            "verified_files": sum(1 for r in ordered_records if r["status"] in {"VERIFIED_PARITY", "HUMAN_APPROVED_DELTA"}),
            "unverified_fallback": sum(1 for r in ordered_records if r["status"] == "UNVERIFIED_FALLBACK"),
        },
    }


def build_modernized_repo_zip(repo_result: dict[str, Any]) -> bytes:
    """
    Export modernized repository .zip containing:
      - modernized/ (Python 3 modules)
      - shims/ (explicit stub templates for quarantined files)
      - audit/proof_manifest.json (Ed25519-signed SHA-256 inventory)
      - audit/change_and_trust_report.md
      - MIGRATION_README.md
    """
    files = repo_result.get("files", [])
    repo_name = repo_result.get("repo_name", "verimodern-repo")

    manifest_inventory = {
        rec["path"]: {
            "status": rec["status"],
            "python_sha256": sha256_hex(rec.get("python_code", "")),
            "c_sha256": sha256_hex(rec.get("c_code", "")),
        }
        for rec in files
    }
    signed_manifest = build_and_sign_manifest(
        module_name=repo_name,
        verification_mode=f"Repository Modernization ({len(files)} C Files)",
        status="REPO_AUDIT_READY",
        repair_attempts_used=0,
        end_to_end_latency_ms=int(repo_result.get("latency_ms", 0)),
        gcov_c_branch_coverage_pct=0.0,
        original_c_source=json.dumps(sorted(manifest_inventory.keys())),
        verified_python3=json.dumps(manifest_inventory, sort_keys=True),
        test_vectors=[],
        gcov_summary="repo_batch",
    )
    signed_manifest["file_inventory"] = manifest_inventory

    report_lines = [
        f"# VeriModern Repository Change & Trust Report — `{repo_name}`",
        "",
        f"- **Source Mode:** `{repo_result.get('source_mode')}` (ref: `{repo_result.get('ref')}`)",
        f"- **Bottom-Up Order:** `{' -> '.join(repo_result.get('dependency_graph', {}).get('bottom_up_order', []))}`",
        "",
        "## Per-File Status Inventory",
        "",
        "| File | Honest Status | Secrets Scrubbed | Note |",
        "| :--- | :--- | :---: | :--- |",
    ]
    for rec in files:
        report_lines.append(
            f"| `{rec['path']}` | `{rec['status']}` | {len(rec.get('scrubbed_secrets', []))} | {rec.get('note', '')} |"
        )
    report_lines.extend([
        "",
        "## Open Risks & Limitations",
        "- Files marked `MANUAL_STUB_REQUIRED` contain unsafe I/O or non-scalar/struct pointers and were NOT executed.",
        "- Files marked `UNVERIFIED_FALLBACK` require live differential oracle verification before production use.",
        "",
    ])

    readme_text = (
        f"# Modernized Repository: {repo_name}\n\n"
        "Generated by **VeriModern**.\n\n"
        "## Structure\n"
        "- `modernized/` — Translated Python 3 modules (keyed by full relative path)\n"
        "- `shims/` — Typed stub contracts for `MANUAL_STUB_REQUIRED` files\n"
        "- `audit/proof_manifest.json` — Ed25519-signed SHA-256 inventory\n"
        "- `audit/change_and_trust_report.md` — Repo-wide audit & limitations\n"
    )

    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        for rec in files:
            rel_py = Path(rec["path"]).with_suffix(".py").as_posix()
            if rec.get("is_stub"):
                stub_rel = Path(rec["path"]).with_name(f"{Path(rec['path']).stem}_stub.py").as_posix()
                zf.writestr(f"shims/{stub_rel}", rec.get("python_code", ""))
            else:
                zf.writestr(f"modernized/{rel_py}", rec.get("python_code", ""))
        zf.writestr("audit/proof_manifest.json", json.dumps(signed_manifest, indent=2))
        zf.writestr("audit/change_and_trust_report.md", "\n".join(report_lines))
        zf.writestr("MIGRATION_README.md", readme_text)
    buf.seek(0)
    return buf.getvalue()

"""
VeriModern Multi-File Repository Ingestion & Dependency Call-Graph Builder.

Supports:
  - 1-click multi-file demo repo (shared header + payroll_tax.c + ledger_modulo.c + legacy_io_audit.c)
  - Safe .zip archive upload (with zip-slip protection)
  - Public GitHub repository URL ingestion
"""

from __future__ import annotations

import io
import re
import urllib.error
import urllib.request
import zipfile
from collections import defaultdict, deque
from pathlib import Path
from typing import Any

from parser import analyze_c_module

ROOT_DIR = Path(__file__).resolve().parent.parent
SAMPLES_DIR = ROOT_DIR / "samples"

LOCAL_INCLUDE_RE = re.compile(r'^\s*#\s*include\s+"([^"]+)"', re.MULTILINE)
GITHUB_URL_RE = re.compile(
    r"^https?://(?:www\.)?github\.com/([A-Za-z0-9_.-]+)/([A-Za-z0-9_.-]+?)(?:\.git)?(?:/tree/([A-Za-z0-9_./-]+))?/?$"
)
MAX_ZIP_BYTES = 15 * 1024 * 1024  # 15 MB limit
MAX_SOURCE_FILES = 60

DEMO_SHARED_HEADER = """/*
 * Shared legacy module declarations (verimodern_common.h)
 * VeriModern Multi-File Demo Repository
 */
#ifndef VERIMODERN_COMMON_H
#define VERIMODERN_COMMON_H

double compute_annual_tax(double gross_salary, int regime_code);
int compute_bucket_checksum(int delta_amount, int num_buckets);
int reconcile_audit_batch(int batch_id, int record_count);

#endif /* VERIMODERN_COMMON_H */
"""


def _safe_rel_path(member_name: str) -> str | None:
    normalized = member_name.replace("\\", "/").lstrip("/")
    if not normalized or ".." in normalized.split("/"):
        return None
    parts = normalized.split("/")
    # Ignore hidden / build directories
    if any(p in {".git", "node_modules", "__pycache__", "build", "dist"} for p in parts):
        return None
    return normalized


def _extract_c_and_h_from_zip(zip_bytes: bytes) -> tuple[dict[str, str], dict[str, str]]:
    if len(zip_bytes) > MAX_ZIP_BYTES:
        raise ValueError("Uploaded archive exceeds 15 MB safety limit.")

    c_files: dict[str, str] = {}
    h_files: dict[str, str] = {}

    with zipfile.ZipFile(io.BytesIO(zip_bytes), "r") as zf:
        for info in zf.infolist():
            if info.is_dir():
                continue
            rel = _safe_rel_path(info.filename)
            if not rel:
                continue
            suffix = Path(rel).suffix.lower()
            if suffix not in {".c", ".h"}:
                continue
            if len(c_files) + len(h_files) >= MAX_SOURCE_FILES:
                break
            content = zf.read(info).decode("utf-8", errors="replace")
            if suffix == ".c":
                c_files[rel] = content
            else:
                h_files[rel] = content

    return c_files, h_files


def fetch_github_repo_zip(github_url: str) -> tuple[str, bytes]:
    """Download public GitHub repository archive as zip bytes."""
    match = GITHUB_URL_RE.match(github_url.strip())
    if not match:
        raise ValueError("Invalid public GitHub repository URL. Expected https://github.com/<owner>/<repo>.")
    owner, repo, branch = match.groups()
    ref = branch if branch else "HEAD"
    archive_url = f"https://github.com/{owner}/{repo}/archive/{ref}.zip"

    req = urllib.request.Request(
        archive_url,
        headers={"User-Agent": "VeriModern-RepoIngest/1.0"},
    )
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            data = resp.read(MAX_ZIP_BYTES + 1)
    except urllib.error.HTTPError as exc:
        raise RuntimeError(f"GitHub archive download failed (HTTP {exc.code}) for {owner}/{repo}.") from exc
    except urllib.error.URLError as exc:
        raise RuntimeError(f"Could not reach GitHub: {exc.reason}") from exc

    if len(data) > MAX_ZIP_BYTES:
        raise ValueError("Repository archive exceeds 15 MB safety limit.")
    return f"{owner}/{repo}", data


def load_demo_repo_sources() -> tuple[str, dict[str, str], dict[str, str]]:
    """Build the 1-click Multi-File Demo Repo from samples/ + shared header."""
    h_files = {"include/verimodern_common.h": DEMO_SHARED_HEADER}
    c_files: dict[str, str] = {}
    for sample_name in ("payroll_tax.c", "ledger_modulo.c", "legacy_io_audit.c"):
        path = SAMPLES_DIR / sample_name
        if path.exists():
            c_files[sample_name] = path.read_text(encoding="utf-8")
    return "verimodern-demo-repo", c_files, h_files


def build_repo_analysis(
    repo_name: str,
    source_type: str,
    c_files: dict[str, str],
    h_files: dict[str, str],
) -> dict[str, Any]:
    """Analyze every C file, detect dependencies, and compute topological execution order."""
    analyzed_files: list[dict[str, Any]] = []
    all_nodes: list[dict[str, Any]] = []
    func_names: set[str] = set()
    func_to_file: dict[str, str] = {}
    total_redactions = 0

    for rel_path in sorted(c_files.keys()):
        code = c_files[rel_path]
        mod_name = Path(rel_path).name
        analysis = analyze_c_module(code, module_name=mod_name)
        includes = LOCAL_INCLUDE_RE.findall(code)
        total_redactions += len(analysis.scrubbed_secrets)

        file_funcs: list[dict[str, Any]] = []
        for fn in analysis.functions:
            func_names.add(fn.name)
            func_to_file[fn.name] = rel_path
            gated = fn.status == "MANUAL_STUB_REQUIRED"
            node = {
                "id": f"{rel_path}::{fn.name}",
                "function_name": fn.name,
                "file": rel_path,
                "module_name": mod_name,
                "status": "Manual Stub Required" if gated else "Pending Verify",
                "gated": gated,
                "side_effects": [se.to_dict() for se in fn.side_effects],
                "c_line_range": fn.c_line_range,
                "parameters": [p.to_dict() for p in fn.parameters],
                "dependencies": [],
            }
            all_nodes.append(node)
            file_funcs.append(
                {
                    "name": fn.name,
                    "status": "Manual Stub Required" if gated else "Pure",
                    "gated": gated,
                    "c_line_range": fn.c_line_range,
                    "parameters": [p.to_dict() for p in fn.parameters],
                    "side_effects": [se.to_dict() for se in fn.side_effects],
                }
            )

        analyzed_files.append(
            {
                "path": rel_path,
                "module_name": mod_name,
                "status": analysis.status,
                "includes": includes,
                "c_code": code,
                "scrubbed_c_code": analysis.scrubbed_c_code,
                "scrubbed_secrets": [s.to_dict() for s in analysis.scrubbed_secrets],
                "functions": file_funcs,
            }
        )

    # Detect inter-function call edges inside the repo
    edges: list[dict[str, str]] = []
    adj: dict[str, list[str]] = defaultdict(list)
    indegree: dict[str, int] = {n["function_name"]: 0 for n in all_nodes}

    for rel_path, code in c_files.items():
        analysis = analyze_c_module(code, module_name=Path(rel_path).name)
        for fn in analysis.functions:
            deps: list[str] = []
            for candidate in func_names:
                if candidate == fn.name:
                    continue
                if re.search(rf"\b{re.escape(candidate)}\s*\(", fn.c_code):
                    deps.append(candidate)
                    edges.append({"from": fn.name, "to": candidate, "type": "calls"})
                    adj[candidate].append(fn.name)
                    indegree[fn.name] = indegree.get(fn.name, 0) + 1
            for node in all_nodes:
                if node["function_name"] == fn.name and node["file"] == rel_path:
                    node["dependencies"] = sorted(deps)

    # Topological sort (Kahn's algorithm) so leaf/dependency functions run before callers
    queue = deque(sorted(k for k, deg in indegree.items() if deg == 0))
    execution_order: list[str] = []
    while queue:
        curr = queue.popleft()
        execution_order.append(curr)
        for nxt in sorted(adj.get(curr, [])):
            indegree[nxt] -= 1
            if indegree[nxt] == 0:
                queue.append(nxt)

    # Append any cyclic nodes deterministically
    for n in all_nodes:
        if n["function_name"] not in execution_order:
            execution_order.append(n["function_name"])

    pure_count = sum(1 for n in all_nodes if not n["gated"])
    gated_count = sum(1 for n in all_nodes if n["gated"])

    return {
        "repo_name": repo_name,
        "source_type": source_type,
        "headers": [{"path": p, "content": h_files[p]} for p in sorted(h_files.keys())],
        "files": analyzed_files,
        "call_graph": {
            "nodes": all_nodes,
            "edges": edges,
            "execution_order": execution_order,
        },
        "summary": {
            "total_files": len(c_files) + len(h_files),
            "total_c_files": len(c_files),
            "total_headers": len(h_files),
            "total_functions": len(all_nodes),
            "pure_functions": pure_count,
            "gated_stubs": gated_count,
            "total_redactions": total_redactions,
        },
    }


def ingest_demo_repo() -> dict[str, Any]:
    name, c_files, h_files = load_demo_repo_sources()
    return build_repo_analysis(name, "demo", c_files, h_files)


def ingest_zip_bytes(repo_name: str, zip_bytes: bytes) -> dict[str, Any]:
    c_files, h_files = _extract_c_and_h_from_zip(zip_bytes)
    if not c_files:
        raise ValueError("Archive contains no .c source files.")
    return build_repo_analysis(repo_name, "zip", c_files, h_files)


def ingest_github_url(github_url: str) -> dict[str, Any]:
    repo_name, zip_bytes = fetch_github_repo_zip(github_url)
    c_files, h_files = _extract_c_and_h_from_zip(zip_bytes)
    if not c_files:
        raise ValueError(f"Repository {repo_name} contains no .c source files.")
    return build_repo_analysis(repo_name, "github_url", c_files, h_files)

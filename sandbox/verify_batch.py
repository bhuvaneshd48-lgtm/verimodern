"""
VeriModern Hardened Sandbox Differential Runner (/runner/verify_batch.py).

Runs inside the locked-down Docker container:
  docker run --rm --network=none --read-only --cap-drop=ALL \
    --security-opt=no-new-privileges \
    --tmpfs /work:rw,exec,nosuid,size=64m --memory=256m --cpus=1.0 \
    --pids-limit=64 --user 1000:1000 \
    -v <job_dir>:/input:ro verimodern-sandbox:latest \
    python3 /runner/verify_batch.py

Also supports local fallback execution when VERIMODERN_INPUT_DIR and
VERIMODERN_WORK_DIR environment variables are set.
"""

from __future__ import annotations

import itertools
import json
import math
import os
import random
import re
import shutil
import subprocess
import time
from pathlib import Path
from typing import Any

INPUT_DIR = Path(os.environ.get("VERIMODERN_INPUT_DIR", "/input"))
WORK_DIR = Path(os.environ.get("VERIMODERN_WORK_DIR", "/work"))


def copy_inputs_to_work() -> None:
    """Copy read-only /input job files into writable /work tmpfs."""
    WORK_DIR.mkdir(parents=True, exist_ok=True)
    if not INPUT_DIR.exists():
        raise FileNotFoundError(f"Input directory not found: {INPUT_DIR}")
    for item in INPUT_DIR.iterdir():
        dest = WORK_DIR / item.name
        if item.is_file():
            shutil.copy2(item, dest)


def compile_c_with_coverage(c_files: list[str], binary_name: str = "oracle_bin") -> Path:
    """Compile original C + harness inside /work with gcc -O0 --coverage (and UBSan if available)."""
    binary_path = WORK_DIR / binary_name
    extra_flags: list[str] = []
    if os.name == "nt":
        if not binary_name.endswith(".exe"):
            binary_path = WORK_DIR / f"{binary_name}.exe"
        # Work around WinLibs MinGW64 ld.exe splitting default-manifest.o when install path has spaces
        specs_path = WORK_DIR / "_win_no_manifest.specs"
        specs_path.write_text("*endfile:\ncrtend.o%s\n", encoding="utf-8")
        extra_flags.append(f"-specs={specs_path.name}")

    # Try compiling with UBSan (non-fatal halt_on_error=0 at runtime); fall back cleanly if libubsan missing
    ubsan_cmd = ["gcc", "-O0", "--coverage", "-fsanitize=undefined", *extra_flags, *c_files, "-lm", "-o", str(binary_path.name)]
    proc = subprocess.run(
        ubsan_cmd,
        cwd=str(WORK_DIR),
        capture_output=True,
        text=True,
        timeout=30,
        check=False,
    )
    if proc.returncode != 0:
        cmd = ["gcc", "-O0", "--coverage", *extra_flags, *c_files, "-lm", "-o", str(binary_path.name)]
        proc = subprocess.run(
            cmd,
            cwd=str(WORK_DIR),
            capture_output=True,
            text=True,
            timeout=30,
            check=False,
        )
        if proc.returncode != 0:
            raise RuntimeError(f"C compilation failed:\n{proc.stderr}")
    return binary_path


def outputs_match(c_val: str, py_val: object, c_type: str) -> bool:
    """Compare C stdout value against Python return value."""
    if c_type in {"double", "float"}:
        try:
            return math.isclose(float(c_val), float(py_val), rel_tol=1e-6, abs_tol=1e-6)
        except (TypeError, ValueError):
            return False
    try:
        return int(round(float(str(c_val).strip()))) == int(py_val) if isinstance(py_val, int) else str(c_val).strip() == str(py_val).strip()
    except (TypeError, ValueError):
        return str(c_val).strip() == str(py_val).strip()


def _clamp(val: float | int, pmin: float | int, pmax: float | int, c_type: str) -> float | int:
    clamped = max(float(pmin), min(float(pmax), float(val)))
    if c_type in {"int", "long"}:
        return int(round(clamped))
    return round(clamped, 4)


def _param_candidates(param: dict[str, Any], boundary_hints: list[float | int]) -> list[float | int]:
    c_type = param.get("c_type", "int")
    pmin = param.get("min", -1000 if c_type in {"int", "long"} else 0.0)
    pmax = param.get("max", 1000 if c_type in {"int", "long"} else 100000.0)
    candidates: list[float | int] = []
    seen: set[float] = set()

    def _add(v: float | int) -> None:
        cv = _clamp(v, pmin, pmax, c_type)
        fv = float(cv)
        if fv not in seen:
            seen.add(fv)
            candidates.append(cv)

    if c_type in {"double", "float"}:
        # Include exact boundary hints and half-step rounding probes
        for hint in boundary_hints:
            fh = float(hint)
            _add(fh)
            _add(fh - 0.01)
            _add(fh + 0.01)
            _add(fh + 5.0)
        for extra in (0.0, 99999.99, 100000.0, 100000.01, 100005.0, 100015.0, 150005.0, 500000.0, 500000.01, 600005.0):
            _add(extra)
        _add(pmin)
        _add(pmax)
    else:
        for hint in boundary_hints:
            if float(hint).is_integer():
                ih = int(hint)
                _add(ih)
                _add(ih - 1)
                _add(ih + 1)
        for extra in (0, 1, -1, 2, 3, -3, -7, 7, -10, -11, 11):
            _add(extra)
        _add(pmin)
        _add(pmax)

    return candidates


def generate_test_vectors(contract: dict[str, Any], min_cases: int = 50) -> list[dict[str, float | int]]:
    """
    Generate >= 50 deterministic contract-guided boundary & random test vectors.
    Prioritizes boundary hints, rounding traps (e.g. 100005.0), and negative modulo traps (-7, 3).
    """
    params = contract.get("parameters", [])
    hints = contract.get("boundary_hints", [])
    if not params:
        return [{}]

    rng = random.Random(42)
    vectors: list[dict[str, float | int]] = []
    seen: set[tuple[Any, ...]] = set()

    def _add_vec(vals: list[float | int]) -> None:
        key = tuple(vals)
        if key in seen:
            return
        seen.add(key)
        vectors.append({p["name"]: v for p, v in zip(params, vals)})

    per_param_cands = [_param_candidates(p, hints) for p in params]

    # Seed explicit classic semantic-bug probes first when matching parameter shapes
    if len(params) == 2:
        t0, t1 = params[0].get("c_type"), params[1].get("c_type")
        if t0 in {"double", "float"} and t1 in {"int", "long"}:
            p0_min, p0_max = params[0]["min"], params[0]["max"]
            p1_min, p1_max = params[1]["min"], params[1]["max"]
            for s, r in (
                (0.0, 0),
                (99999.99, 1),
                (100000.0, 1),
                (100000.01, 1),
                (100005.0, 1),
                (150005.0, 0),
                (500000.0, 1),
                (500000.0, 2),
                (500000.01, 2),
                (600005.0, 2),
            ):
                _add_vec([_clamp(s, p0_min, p0_max, t0), _clamp(r, p1_min, p1_max, t1)])
        elif t0 in {"int", "long"} and t1 in {"int", "long"}:
            p0_min, p0_max = params[0]["min"], params[0]["max"]
            p1_min, p1_max = params[1]["min"], params[1]["max"]
            for a, b in (
                (-7, 3),
                (-10, 3),
                (-1, 2),
                (7, 3),
                (0, 0),
                (5, 0),
                (-11, 4),
                (15, 4),
                (-100, 7),
                (100, 7),
            ):
                _add_vec([_clamp(a, p0_min, p0_max, t0), _clamp(b, p1_min, p1_max, t1)])

    # Add combinations from boundary candidates (capped before random fill)
    if len(params) <= 3:
        for combo in itertools.product(*(c[:6] for c in per_param_cands)):
            _add_vec(list(combo))
            if len(vectors) >= min_cases - 15:
                break

    # Fill remaining vectors with deterministic random inputs within parameter bounds
    attempts = 0
    while len(vectors) < min_cases and attempts < min_cases * 20:
        attempts += 1
        row: list[float | int] = []
        for p in params:
            c_type = p.get("c_type", "int")
            pmin = float(p.get("min", 0))
            pmax = float(p.get("max", 1000))
            if c_type in {"double", "float"}:
                if pmax > 100000.0 and rng.random() < 0.5:
                    # Bias half of float samples near typical slab boundaries
                    val = rng.uniform(max(pmin, 50000.0), min(pmax, 800000.0))
                else:
                    val = rng.uniform(pmin, pmax)
                row.append(round(val, 2))
            else:
                row.append(rng.randint(int(pmin), int(pmax)))
        _add_vec(row)

    return vectors


def run_c_binary(
    binary_path: Path,
    params: list[dict[str, Any]],
    vectors: list[dict[str, float | int]],
) -> tuple[list[str], list[str]]:
    """Execute compiled C oracle binary once over all test vectors via stdin and return (stdout_lines, ubsan_lines)."""
    stdin_lines = []
    for vec in vectors:
        stdin_lines.append(" ".join(str(vec[p["name"]]) for p in params))
    stdin_payload = "\n".join(stdin_lines) + "\n"

    # Persist inputs.txt inside /work for batch traceability
    (WORK_DIR / "inputs.txt").write_text(stdin_payload, encoding="utf-8")

    env = os.environ.copy()
    env["UBSAN_OPTIONS"] = "halt_on_error=0:print_stacktrace=0"

    proc = subprocess.run(
        [str(binary_path)],
        input=stdin_payload,
        env=env,
        cwd=str(WORK_DIR),
        capture_output=True,
        text=True,
        timeout=15,
        check=False,
    )
    if proc.returncode != 0:
        raise RuntimeError(f"C oracle binary failed (exit {proc.returncode}):\n{proc.stderr}")
    stdout_lines = [line.strip() for line in proc.stdout.splitlines() if line.strip() != ""]
    (WORK_DIR / "c_outputs.txt").write_text("\n".join(stdout_lines) + "\n", encoding="utf-8")
    ubsan_lines = [
        line.strip()
        for line in (proc.stderr or "").splitlines()
        if "runtime error:" in line.lower()
    ]
    return stdout_lines, ubsan_lines


def load_python_function(py_path: Path, func_name: str):
    """Load the candidate translated Python function from modern.py."""
    code = py_path.read_text(encoding="utf-8")
    namespace: dict[str, Any] = {}
    exec(compile(code, str(py_path), "exec"), namespace)
    fn = namespace.get(func_name)
    if not callable(fn):
        raise RuntimeError(f"Translated Python function '{func_name}' not found in {py_path.name}")
    return fn


def parse_gcov_coverage(source_filename: str) -> tuple[float, str]:
    """Run gcov -b on the original C source file inside WORK_DIR and parse branch/line coverage."""
    stem = Path(source_filename).stem
    gcda_matches = sorted(WORK_DIR.glob(f"*{stem}*.gcda"))
    if not gcda_matches:
        gcda_matches = sorted(WORK_DIR.glob("*.gcda"))

    target_arg = gcda_matches[0].name if gcda_matches else source_filename
    proc = subprocess.run(
        ["gcov", "-b", target_arg],
        cwd=str(WORK_DIR),
        capture_output=True,
        text=True,
        timeout=15,
        check=False,
    )
    output = (proc.stdout or "") + "\n" + (proc.stderr or "")
    lines = [ln.strip() for ln in output.splitlines() if ln.strip()]

    # Focus on the section for source_filename
    branch_pct: float | None = None
    line_pct: float | None = None
    in_target = False

    for line in lines:
        if line.startswith("File '"):
            in_target = source_filename in line or stem in line
            continue
        if in_target or len(lines) <= 8:
            m_taken = re.search(r"Taken at least once:\s*([0-9.]+)%", line)
            if m_taken:
                branch_pct = float(m_taken.group(1))
            m_branch = re.search(r"Branches executed:\s*([0-9.]+)%", line)
            if m_branch and branch_pct is None:
                branch_pct = float(m_branch.group(1))
            m_line = re.search(r"Lines executed:\s*([0-9.]+)%", line)
            if m_line:
                line_pct = float(m_line.group(1))

    if branch_pct is not None and branch_pct > 0:
        pct = round(branch_pct, 1)
    elif line_pct is not None:
        pct = round(line_pct, 1)
    elif branch_pct is not None:
        pct = round(branch_pct, 1)
    else:
        pct = 0.0

    summary = f"source={source_filename}; branch_pct={branch_pct}; line_pct={line_pct}"
    return pct, summary


def collect_uncovered_lines(source_filename: str) -> list[int]:
    """Read generated .gcov file to list any unexecuted executable line numbers (#####)."""
    gcov_file = WORK_DIR / f"{source_filename}.gcov"
    if not gcov_file.exists():
        matches = sorted(WORK_DIR.glob(f"*{Path(source_filename).stem}*.gcov"))
        if not matches:
            return []
        gcov_file = matches[0]
    uncovered: list[int] = []
    for raw in gcov_file.read_text(encoding="utf-8", errors="ignore").splitlines():
        parts = raw.split(":", 2)
        if len(parts) >= 2 and parts[0].strip().startswith("#####"):
            try:
                uncovered.append(int(parts[1].strip()))
            except ValueError:
                pass
    return uncovered


def _execute_custom_input(
    binary_path: Path,
    py_fn: Any,
    contract: dict[str, Any],
    custom_inputs: dict[str, float | int],
    started: float,
) -> dict[str, Any]:
    params = contract.get("parameters", [])
    return_type = contract.get("return_type", "double")
    vector = {p["name"]: custom_inputs[p["name"]] for p in params}
    c_outputs, _ = run_c_binary(binary_path, params, [vector])
    c_out = c_outputs[0] if c_outputs else ""

    py_args = [
        int(vector[p["name"]]) if p.get("c_type") in {"int", "long"} else float(vector[p["name"]])
        for p in params
    ]
    try:
        py_raw = py_fn(*py_args)
        py_out = str(py_raw)
        matched = outputs_match(c_out, py_raw, return_type)
    except Exception as exc:
        py_out = f"ERROR: {exc}"
        matched = False

    return {
        "status": "MATCH" if matched else "MISMATCH",
        "inputs": vector,
        "c_output": c_out,
        "python_output": py_out,
        "matched": matched,
        "latency_ms": round((time.perf_counter() - started) * 1000),
    }


def main() -> None:
    started = time.perf_counter()
    try:
        copy_inputs_to_work()

        contract_path = WORK_DIR / "contract.json"
        if not contract_path.exists():
            raise FileNotFoundError("contract.json missing from sandbox input")
        contract = json.loads(contract_path.read_text(encoding="utf-8"))

        module_file = contract.get("module", "target.c")
        target_c = Path(module_file).name
        if not (WORK_DIR / target_c).exists():
            # Fallback to first non-harness .c file
            candidates = [p.name for p in WORK_DIR.glob("*.c") if p.name != "harness.c"]
            if not candidates:
                raise FileNotFoundError("No target .c file found in sandbox input")
            target_c = candidates[0]

        harness_c = "harness.c"
        if not (WORK_DIR / harness_c).exists():
            raise FileNotFoundError("harness.c missing from sandbox input")

        py_path = WORK_DIR / "modern.py"
        if not py_path.exists():
            raise FileNotFoundError("modern.py missing from sandbox input")

        func_name = contract["function_name"]
        params = contract.get("parameters", [])
        return_type = contract.get("return_type", "double")

        binary_path = compile_c_with_coverage([target_c, harness_c])
        py_fn = load_python_function(py_path, func_name)

        custom_path = WORK_DIR / "custom_input.json"
        if custom_path.exists():
            custom_inputs = json.loads(custom_path.read_text(encoding="utf-8"))
            result = _execute_custom_input(binary_path, py_fn, contract, custom_inputs, started)
            print(json.dumps(result))
            return

        requested_count = int(contract.get("test_count", 2000))
        test_count = max(50, min(5000, requested_count))

        if not contract.get("source_code"):
            contract["source_code"] = (WORK_DIR / target_c).read_text(encoding="utf-8", errors="ignore")

        try:
            from fuzzer import generate_test_vectors as fuzzer_vectors
            vectors = fuzzer_vectors(contract, count=test_count)
        except Exception:
            vectors = generate_test_vectors(contract, min_cases=test_count)

        c_outputs, ubsan_lines = run_c_binary(binary_path, params, vectors)

        pass_count = 0
        all_failures: list[dict[str, Any]] = []
        results_preview: list[dict[str, Any]] = []

        for idx, vec in enumerate(vectors):
            c_out = c_outputs[idx] if idx < len(c_outputs) else ""
            py_args = [
                int(vec[p["name"]]) if p.get("c_type") in {"int", "long"} else float(vec[p["name"]])
                for p in params
            ]
            err_msg = None
            try:
                py_raw = py_fn(*py_args)
                py_out = str(py_raw)
                matched = outputs_match(c_out, py_raw, return_type)
            except Exception as exc:
                py_out = f"ERROR: {exc}"
                err_msg = str(exc)
                matched = False

            if matched:
                pass_count += 1
            else:
                all_failures.append({
                    "test_index": idx,
                    "inputs": vec,
                    "c_output": c_out,
                    "python_output": py_out,
                    "py_output": py_out,
                    "error": err_msg,
                })

            if len(results_preview) < 60 or not matched:
                if len(results_preview) < 80:
                    results_preview.append({
                        "inputs": vec,
                        "c_output": c_out,
                        "python_output": py_out,
                        "matched": matched,
                    })

        # Sort failures by smallest absolute input magnitude so simplest counterexamples surface first
        all_failures.sort(key=lambda f: sum(abs(float(v)) for v in f["inputs"].values()))
        top_failures = all_failures[:5]
        counterexample = top_failures[0] if top_failures else None

        ub_examples = [{"message": ln} for ln in ubsan_lines[:5]]
        ub_flagged = len(ubsan_lines)

        gcov_pct, gcov_summary = parse_gcov_coverage(target_c)
        uncovered_lines = collect_uncovered_lines(target_c)
        runtime_ms = round((time.perf_counter() - started) * 1000)
        failed_count = len(vectors) - pass_count
        status = "VERIFIED" if failed_count == 0 and len(vectors) > 0 else "MISMATCH"

        result = {
            "status": status,
            "pass_count": pass_count,
            "total_tests": len(vectors),
            "test_count": len(vectors),
            "passed": pass_count,
            "failed": failed_count,
            "ub_flagged": ub_flagged,
            "total": len(vectors),
            "gcov_pct": gcov_pct,
            "gcov_percent": gcov_pct,
            "gcov_summary": gcov_summary,
            "uncovered_lines": uncovered_lines,
            "latency_ms": runtime_ms,
            "runtime_ms": runtime_ms,
            "execution_mode": "batch",
            "compile_error": None,
            "counterexample": counterexample,
            "failures": top_failures,
            "ub_examples": ub_examples,
            "test_vectors": results_preview,
        }
        print(json.dumps(result))
    except Exception as exc:
        runtime_ms = round((time.perf_counter() - started) * 1000)
        result = {
            "status": "SANDBOX_ERROR",
            "error": str(exc),
            "compile_error": str(exc),
            "pass_count": 0,
            "total_tests": 0,
            "test_count": 0,
            "passed": 0,
            "failed": 0,
            "ub_flagged": 0,
            "total": 0,
            "gcov_pct": 0.0,
            "gcov_percent": 0.0,
            "gcov_summary": "",
            "latency_ms": runtime_ms,
            "runtime_ms": runtime_ms,
            "execution_mode": "batch",
            "counterexample": None,
            "failures": [],
            "ub_examples": [],
            "test_vectors": [],
        }
        print(json.dumps(result))


if __name__ == "__main__":
    main()

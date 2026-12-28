"""In-container differential verification executor for VeriModern."""

from __future__ import annotations

import importlib.util
import json
import math
import os
import re
import shutil
import subprocess
import time
from pathlib import Path
from typing import Any

INPUT_DIR = Path(os.environ.get("VERIMODERN_INPUT_DIR", "/input"))
WORK_DIR = Path(os.environ.get("VERIMODERN_WORK_DIR", "/work"))
PER_CASE_TIMEOUT_SEC = 2.0
MAX_FAILURES = 5


def _copy_inputs_to_work() -> None:
    """Copy all files from read-only /input into writable /work."""
    WORK_DIR.mkdir(parents=True, exist_ok=True)
    for item in INPUT_DIR.iterdir():
        if item.is_file():
            shutil.copy2(item, WORK_DIR / item.name)


def _load_python_target(candidate_path: Path, func_name: str) -> Any:
    """Dynamically load candidate.py and resolve func_name."""
    spec = importlib.util.spec_from_file_location("candidate", str(candidate_path))
    if spec is None or spec.loader is None:
        raise ImportError(f"Could not load module spec from {candidate_path}")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    if not hasattr(module, func_name):
        raise AttributeError(f"Function '{func_name}' not found in candidate.py")
    return getattr(module, func_name)


def _parse_c_output(raw: str, py_val: Any) -> Any:
    """Parse C stdout string into a Python scalar matching py_val's type where possible."""
    text = raw.strip()
    if isinstance(py_val, bool):
        if text.lower() in {"1", "true"}:
            return True
        if text.lower() in {"0", "false"}:
            return False
    if isinstance(py_val, int) and not isinstance(py_val, bool):
        try:
            return int(text)
        except ValueError:
            pass
    if isinstance(py_val, float):
        try:
            return float(text)
        except ValueError:
            pass
    # Fallback: try int then float, else raw string
    try:
        return int(text)
    except ValueError:
        try:
            return float(text)
        except ValueError:
            return text


def _outputs_match(c_val: Any, py_val: Any) -> bool:
    """Compare C output and Python output with exact int/bool or 1e-6 float tolerance."""
    if isinstance(py_val, bool) or isinstance(c_val, bool):
        return bool(c_val) == bool(py_val)
    if isinstance(py_val, int) and isinstance(c_val, int):
        return c_val == py_val
    if isinstance(py_val, (int, float)) and isinstance(c_val, (int, float)):
        c_f = float(c_val)
        py_f = float(py_val)
        if not (math.isfinite(c_f) and math.isfinite(py_f)):
            return False
        return abs(c_f - py_f) <= 1e-6
    return str(c_val).strip() == str(py_val).strip()


def _parse_gcov_percent(work_dir: Path) -> float:
    """Run gcov -b -c harness.c inside work_dir and return coverage percentage (0.0-100.0)."""
    gcda_path = work_dir / "harness.gcda"
    if not gcda_path.exists():
        return 0.0

    proc = subprocess.run(
        ["gcov", "-b", "-c", "harness.c"],
        cwd=str(work_dir),
        capture_output=True,
        text=True,
        check=False,
        timeout=5.0,
    )
    output = proc.stdout + "\n" + proc.stderr

    # Prefer branch coverage if available, else fall back to line coverage
    branch_matches = re.findall(r"Branches executed:\s*([0-9]+(?:\.[0-9]+)?)%", output)
    if branch_matches:
        return round(float(branch_matches[0]), 2)

    line_matches = re.findall(r"Lines executed:\s*([0-9]+(?:\.[0-9]+)?)%", output)
    if line_matches:
        return round(float(line_matches[0]), 2)

    return 0.0


def main() -> None:
    started = time.perf_counter()
    _copy_inputs_to_work()
    os.chdir(WORK_DIR)

    payload = json.loads((WORK_DIR / "payload.json").read_text(encoding="utf-8"))
    func_name: str = payload["func_name"]
    test_inputs: list[list[Any]] = payload.get("test_inputs", [])
    total = len(test_inputs)

    compile_proc = subprocess.run(
        ["gcc", "-O0", "--coverage", "-Wall", "-Wextra", "harness.c", "-o", "c_bin", "-lm"],
        cwd=str(WORK_DIR),
        capture_output=True,
        text=True,
        check=False,
    )
    if compile_proc.returncode != 0:
        result = {
            "passed": 0,
            "total": total,
            "gcov_percent": 0.0,
            "failures": [],
            "compile_error": compile_proc.stderr.strip() or compile_proc.stdout.strip() or "Compilation failed",
            "runtime_ms": round((time.perf_counter() - started) * 1000),
        }
        print(json.dumps(result))
        return

    try:
        py_target = _load_python_target(WORK_DIR / "candidate.py", func_name)
    except Exception as exc:
        result = {
            "passed": 0,
            "total": total,
            "gcov_percent": 0.0,
            "failures": [{"inputs": [], "c_output": None, "py_output": None, "error": f"Python load error: {exc}"}],
            "compile_error": None,
            "runtime_ms": round((time.perf_counter() - started) * 1000),
        }
        print(json.dumps(result))
        return

    passed = 0
    failures: list[dict[str, Any]] = []
    c_bin_path = str(WORK_DIR / "c_bin")

    for case in test_inputs:
        str_args = [str(arg) for arg in case]
        c_val: Any = None
        py_val: Any = None
        err_msg: str | None = None

        try:
            c_proc = subprocess.run(
                [c_bin_path, *str_args],
                cwd=str(WORK_DIR),
                capture_output=True,
                text=True,
                timeout=PER_CASE_TIMEOUT_SEC,
                check=False,
            )
            if c_proc.returncode != 0:
                err_msg = f"C binary exited with {c_proc.returncode}: {c_proc.stderr.strip()}"
        except subprocess.TimeoutExpired:
            err_msg = f"C binary timed out after {PER_CASE_TIMEOUT_SEC}s"
        except Exception as exc:
            err_msg = f"C execution error: {exc}"

        try:
            py_val = py_target(*case)
        except Exception as exc:
            err_msg = f"{err_msg}; Python error: {exc}" if err_msg else f"Python error: {exc}"

        if err_msg is None:
            c_val = _parse_c_output(c_proc.stdout, py_val)
            if _outputs_match(c_val, py_val):
                passed += 1
                continue
            err_msg = "Output mismatch"

        if len(failures) < MAX_FAILURES:
            failures.append(
                {
                    "inputs": case,
                    "c_output": c_val,
                    "py_output": py_val,
                    "error": err_msg,
                }
            )

    try:
        gcov_percent = _parse_gcov_percent(WORK_DIR)
    except Exception:
        gcov_percent = 0.0

    result = {
        "passed": passed,
        "total": total,
        "gcov_percent": gcov_percent,
        "failures": failures,
        "compile_error": None,
        "runtime_ms": round((time.perf_counter() - started) * 1000),
    }
    print(json.dumps(result))


if __name__ == "__main__":
    main()

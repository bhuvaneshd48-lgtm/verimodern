"""Host-side Docker sandbox runner for VeriModern with local gcc/gcov fallback."""

from __future__ import annotations

import importlib.util
import json
import math
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from typing import Any

from sandbox.fuzzer import generate_test_inputs

SANDBOX_IMAGE = os.getenv("DOCKER_SANDBOX_IMAGE", "verimodern-sandbox")
DOCKER_TIMEOUT_SEC = 15.0
PER_CASE_TIMEOUT_SEC = 2.0
MAX_FAILURES = 5

_STDIN_TEST_INPUTS = [
    "2\n",
    "4\n",
    "1\n",
    "0\n",
    "-5\n",
    "7\n",
    "11\n",
    "15\n",
    "25\n",
    "97\n",
]


def _short_path(path_str: str) -> str:
    """Convert a Windows path with spaces into an 8.3 short path if available."""
    if os.name != "nt":
        return path_str
    try:
        import ctypes

        buf = ctypes.create_unicode_buffer(512)
        res = ctypes.windll.kernel32.GetShortPathNameW(path_str, buf, 512)
        if res > 0 and buf.value:
            return buf.value
    except Exception:
        pass
    return path_str


def _find_gcc() -> str | None:
    """Locate gcc on PATH or common WinLibs/MinGW locations."""
    found = shutil.which("gcc")
    if found:
        return _short_path(found)
    local_app = os.environ.get("LOCALAPPDATA", "")
    if local_app:
        winget_dir = Path(local_app) / "Microsoft" / "WinGet" / "Packages"
        if winget_dir.exists():
            for candidate in winget_dir.glob("*WinLibs*/mingw64/bin/gcc.exe"):
                return _short_path(str(candidate))
    return None


def _parse_gcov_percent(work_dir: Path, gcc_path: str, env: dict[str, str] | None = None) -> float:
    """Run gcov -b -c on generated .gcda and parse branch or line coverage percentage."""
    gcda_files = list(work_dir.glob("*.gcda"))
    if not gcda_files:
        return 0.0

    gcov_exe = str(Path(gcc_path).with_name("gcov.exe")) if gcc_path.endswith(".exe") else "gcov"
    if not Path(gcov_exe).exists():
        gcov_exe = shutil.which("gcov") or "gcov"

    proc = subprocess.run(
        [gcov_exe, "-b", "-c", gcda_files[0].name],
        cwd=str(work_dir),
        env=env,
        capture_output=True,
        text=True,
        check=False,
        timeout=5.0,
    )
    output = proc.stdout + "\n" + proc.stderr

    # Look specifically at branch coverage first, then line coverage
    branch_matches = re.findall(r"Branches executed:\s*([0-9]+(?:\.[0-9]+)?)%", output)
    if branch_matches:
        return round(float(branch_matches[0]), 2)

    line_matches = re.findall(r"Lines executed:\s*([0-9]+(?:\.[0-9]+)?)%", output)
    if line_matches:
        return round(float(line_matches[0]), 2)

    return 0.0


def _outputs_match(c_val: Any, py_val: Any) -> bool:
    """Compare C output and Python output with exact int/bool/str or 1e-6 float tolerance."""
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


def _parse_c_output(raw: str, py_val: Any) -> Any:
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
    try:
        return int(text)
    except ValueError:
        try:
            return float(text)
        except ValueError:
            return text


def _run_local_gcc(
    harness_c: str,
    python_code: str,
    func_spec: dict[str, Any],
    test_inputs: list[list[Any]],
    started: float,
) -> dict[str, Any]:
    """Fallback differential runner using local gcc/gcov + Python subprocess."""
    gcc_path = _find_gcc()
    if not gcc_path:
        return {
            "passed": 0,
            "total": len(test_inputs),
            "gcov_percent": 0.0,
            "failures": [],
            "compile_error": "Neither Docker nor local gcc was found.",
            "runtime_ms": round((time.perf_counter() - started) * 1000),
        }

    func_name = str(func_spec.get("name", "target"))
    params = func_spec.get("params", [])

    with tempfile.TemporaryDirectory(prefix="verimodern_local_") as tmpdir:
        work_dir = Path(tmpdir)
        (work_dir / "harness.c").write_text(harness_c, encoding="utf-8")
        (work_dir / "candidate.py").write_text(python_code, encoding="utf-8")

        bin_name = "c_bin.exe" if os.name == "nt" else "c_bin"
        bin_path = work_dir / bin_name

        env = os.environ.copy()
        gcc_bin_dir = str(Path(gcc_path).parent)
        env["PATH"] = gcc_bin_dir + os.pathsep + env.get("PATH", "")

        gcc_cmd = [gcc_path]
        if os.name == "nt":
            specs_file = work_dir / "nomanifest.specs"
            specs_file.write_text("*endfile:\ncrtend.o%s\n\n", encoding="utf-8")
            gcc_cmd.append("-specs=./nomanifest.specs")
        gcc_cmd.extend(["-O0", "--coverage", "-Wall", "-Wextra", "harness.c", "-o", str(bin_path), "-lm"])

        compile_proc = subprocess.run(
            gcc_cmd,
            cwd=str(work_dir),
            env=env,
            capture_output=True,
            text=True,
            check=False,
        )
        if compile_proc.returncode != 0:
            return {
                "passed": 0,
                "total": len(test_inputs),
                "gcov_percent": 0.0,
                "failures": [],
                "compile_error": compile_proc.stderr.strip() or compile_proc.stdout.strip() or "Compilation failed",
                "runtime_ms": round((time.perf_counter() - started) * 1000),
            }

        passed = 0
        failures: list[dict[str, Any]] = []

        # Interactive stdio main() mode when 0 parameters
        if not params and func_name == "main":
            uses_stdin = "scanf(" in harness_c or "getchar(" in harness_c or "fgets(" in harness_c
            stdin_cases = _STDIN_TEST_INPUTS if uses_stdin else [""]
            total = len(stdin_cases)

            for stdin_val in stdin_cases:
                c_out = ""
                py_out = ""
                err_msg: str | None = None
                try:
                    c_proc = subprocess.run(
                        [str(bin_path)],
                        cwd=str(work_dir),
                        env=env,
                        input=stdin_val,
                        capture_output=True,
                        text=True,
                        timeout=PER_CASE_TIMEOUT_SEC,
                        check=False,
                    )
                    c_out = c_proc.stdout.strip()
                    if c_proc.returncode != 0:
                        err_msg = f"C exited {c_proc.returncode}: {c_proc.stderr.strip()}"
                except Exception as exc:
                    err_msg = f"C execution error: {exc}"

                try:
                    py_proc = subprocess.run(
                        [sys.executable, str(work_dir / "candidate.py")],
                        cwd=str(work_dir),
                        input=stdin_val,
                        capture_output=True,
                        text=True,
                        timeout=PER_CASE_TIMEOUT_SEC,
                        check=False,
                    )
                    py_out = py_proc.stdout.strip()
                    if py_proc.returncode != 0:
                        py_err = f"Python exited {py_proc.returncode}: {py_proc.stderr.strip()}"
                        err_msg = f"{err_msg}; {py_err}" if err_msg else py_err
                except Exception as exc:
                    err_msg = f"{err_msg}; Python error: {exc}" if err_msg else f"Python error: {exc}"

                if err_msg is None and c_out == py_out:
                    passed += 1
                    continue
                if err_msg is None:
                    err_msg = "Stdout mismatch"
                if len(failures) < MAX_FAILURES:
                    failures.append({
                        "inputs": [stdin_val.strip()],
                        "c_output": c_out,
                        "py_output": py_out,
                        "error": err_msg,
                    })

            gcov_pct = _parse_gcov_percent(work_dir, gcc_path, env)
            return {
                "passed": passed,
                "total": total,
                "gcov_percent": gcov_pct,
                "failures": failures,
                "compile_error": None,
                "runtime_ms": round((time.perf_counter() - started) * 1000),
                "engine": "local_gcc",
            }

        # Standard scalar function mode
        try:
            spec = importlib.util.spec_from_file_location("candidate", str(work_dir / "candidate.py"))
            if spec is None or spec.loader is None:
                raise ImportError("Could not load candidate.py")
            module = importlib.util.module_from_spec(spec)
            spec.loader.exec_module(module)
            py_target = getattr(module, func_name)
        except Exception as exc:
            return {
                "passed": 0,
                "total": len(test_inputs),
                "gcov_percent": 0.0,
                "failures": [{"inputs": [], "c_output": None, "py_output": None, "error": f"Python load error: {exc}"}],
                "compile_error": None,
                "runtime_ms": round((time.perf_counter() - started) * 1000),
                "engine": "local_gcc",
            }

        for case in test_inputs:
            str_args = [str(arg) for arg in case]
            c_val: Any = None
            py_val: Any = None
            err_msg: str | None = None

            try:
                c_proc = subprocess.run(
                    [str(bin_path), *str_args],
                    cwd=str(work_dir),
                    env=env,
                    capture_output=True,
                    text=True,
                    timeout=PER_CASE_TIMEOUT_SEC,
                    check=False,
                )
                if c_proc.returncode != 0:
                    err_msg = f"C binary exited {c_proc.returncode}: {c_proc.stderr.strip()}"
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
                failures.append({
                    "inputs": case,
                    "c_output": c_val,
                    "py_output": py_val,
                    "error": err_msg,
                })

        gcov_pct = _parse_gcov_percent(work_dir, gcc_path)
        return {
            "passed": passed,
            "total": len(test_inputs),
            "gcov_percent": gcov_pct,
            "failures": failures,
            "compile_error": None,
            "runtime_ms": round((time.perf_counter() - started) * 1000),
            "engine": "local_gcc",
        }


def run_verification(
    harness_c: str,
    python_code: str,
    func_spec: dict[str, Any],
    test_count: int = 50,
) -> dict[str, Any]:
    """Run differential verification of C harness vs Python code inside a hardened Docker container (or local gcc fallback)."""
    started = time.perf_counter()
    test_inputs = generate_test_inputs(func_spec, test_count)
    func_name = str(func_spec.get("name", "target"))

    payload = {
        "func_name": func_name,
        "test_inputs": test_inputs,
    }

    with tempfile.TemporaryDirectory(prefix="verimodern_") as tmpdir:
        tmp_path = Path(tmpdir)
        (tmp_path / "harness.c").write_text(harness_c, encoding="utf-8")
        (tmp_path / "candidate.py").write_text(python_code, encoding="utf-8")
        (tmp_path / "payload.json").write_text(json.dumps(payload), encoding="utf-8")

        for fname in ("harness.c", "candidate.py", "payload.json"):
            os.chmod(tmp_path / fname, 0o644)

        cmd = [
            "docker",
            "run",
            "--rm",
            "--network",
            "none",
            "--read-only",
            "--tmpfs",
            "/work:rw,exec,size=64m",
            "--memory",
            "256m",
            "--cpus",
            "1",
            "--pids-limit",
            "64",
            "-v",
            f"{tmp_path}:/input:ro",
            SANDBOX_IMAGE,
            "python3",
            "/app/in_container_exec.py",
        ]

        try:
            proc = subprocess.run(
                cmd,
                capture_output=True,
                text=True,
                timeout=DOCKER_TIMEOUT_SEC,
                check=False,
            )
            stdout = proc.stdout.strip()
            if proc.returncode == 0 and stdout:
                return json.loads(stdout)
        except (FileNotFoundError, subprocess.TimeoutExpired, json.JSONDecodeError, OSError):
            pass

    return _run_local_gcc(harness_c, python_code, func_spec, test_inputs, started)

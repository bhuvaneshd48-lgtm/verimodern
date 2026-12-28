"""
VeriModern Hardened Sandbox Differential Runner (/runner/verify_batch.py).

Runs inside the locked-down Docker container:
  docker run --rm --network=none --read-only --cap-drop=ALL \
    --security-opt=no-new-privileges \
    --tmpfs /work:rw,exec,nosuid,size=64m --memory=256m --cpus=1.0 \
    --pids-limit=64 --user 1000:1000 \
    -v <job_dir>:/input:ro verimodern-sandbox:latest \
    python3 /runner/verify_batch.py

IMPORTANT: /input is mounted read-only (:ro). Always copy C source files
to writable /work (tmpfs) before running `gcc -O0 --coverage` so .gcno and
.gcda files can be written without permission errors.
"""

from __future__ import annotations

import json
import math
import os
import shutil
import subprocess
import time
from pathlib import Path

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
    """Compile original C + harness inside /work with gcc -O0 --coverage."""
    binary_path = WORK_DIR / binary_name
    cmd = ["gcc", "-O0", "--coverage", *c_files, "-lm", "-o", str(binary_path)]
    proc = subprocess.run(
        cmd,
        cwd=str(WORK_DIR),
        capture_output=True,
        text=True,
        check=False,
    )
    if proc.returncode != 0:
        raise RuntimeError(f"C compilation failed:\n{proc.stderr}")
    return binary_path


def outputs_match(c_val: str, py_val: object, c_type: str) -> bool:
    """Compare C stdout value against Python return value."""
    if c_type == "double":
        try:
            return math.isclose(float(c_val), float(py_val), rel_tol=1e-6, abs_tol=1e-6)
        except (TypeError, ValueError):
            return False
    return str(c_val).strip() == str(py_val).strip()


def main() -> None:
    started = time.perf_counter()
    # Starter scaffold — Aditya will wire contract-guided 50+ test generation,
    # C oracle execution, Python 3 execution, gcov branch parsing, and JSON stdout.
    result = {
        "status": "SANDBOX_SCAFFOLD_READY",
        "input_dir": str(INPUT_DIR),
        "work_dir": str(WORK_DIR),
        "pass_count": 0,
        "total_tests": 0,
        "gcov_pct": 0.0,
        "latency_ms": round((time.perf_counter() - started) * 1000),
        "counterexample": None,
    }
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()

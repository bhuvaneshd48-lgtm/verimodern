"""Host-side Docker sandbox runner for VeriModern."""

from __future__ import annotations

import json
import os
import subprocess
import tempfile
import time
from pathlib import Path
from typing import Any

from sandbox.fuzzer import generate_test_inputs

SANDBOX_IMAGE = "verimodern-sandbox"
DOCKER_TIMEOUT_SEC = 15.0


def run_verification(
    harness_c: str,
    python_code: str,
    func_spec: dict[str, Any],
    test_count: int = 50,
) -> dict[str, Any]:
    """Run differential verification of C harness vs Python code inside a hardened Docker container."""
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

        # Ensure world-readable permissions so non-root sandboxuser (UID 1000) can read /input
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
        except subprocess.TimeoutExpired:
            return {
                "passed": 0,
                "total": len(test_inputs),
                "gcov_percent": 0.0,
                "failures": [],
                "compile_error": f"Sandbox execution timed out after {DOCKER_TIMEOUT_SEC}s",
                "runtime_ms": round((time.perf_counter() - started) * 1000),
            }
        except Exception as exc:
            return {
                "passed": 0,
                "total": len(test_inputs),
                "gcov_percent": 0.0,
                "failures": [],
                "compile_error": f"Docker invocation failed: {exc}",
                "runtime_ms": round((time.perf_counter() - started) * 1000),
            }

        stdout = proc.stdout.strip()
        if proc.returncode != 0 or not stdout:
            return {
                "passed": 0,
                "total": len(test_inputs),
                "gcov_percent": 0.0,
                "failures": [],
                "compile_error": proc.stderr.strip() or f"Sandbox exited with code {proc.returncode}",
                "runtime_ms": round((time.perf_counter() - started) * 1000),
            }

        try:
            return json.loads(stdout)
        except json.JSONDecodeError as exc:
            return {
                "passed": 0,
                "total": len(test_inputs),
                "gcov_percent": 0.0,
                "failures": [],
                "compile_error": f"Invalid JSON from sandbox: {exc}",
                "runtime_ms": round((time.perf_counter() - started) * 1000),
            }

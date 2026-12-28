"""
VeriModern Host-Side Sandbox Client (sandbox/runner_client.py).

Executes differential verification inside a hardened, network-isolated Docker container
when Docker and the sandbox image are available, and cleanly falls back to local
subprocess execution using gcc/gcov + Python 3 when Docker is unavailable.
"""

from __future__ import annotations

import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from typing import Any

SANDBOX_DIR = Path(__file__).resolve().parent
VERIFY_BATCH_SCRIPT = SANDBOX_DIR / "verify_batch.py"
DEFAULT_DOCKER_IMAGE = os.getenv("DOCKER_SANDBOX_IMAGE", "verimodern-sandbox:latest")


def is_docker_available(image: str = DEFAULT_DOCKER_IMAGE) -> bool:
    """Return True if Docker daemon is reachable and the sandbox image exists locally."""
    if not shutil.which("docker"):
        return False
    try:
        info = subprocess.run(
            ["docker", "image", "inspect", image],
            capture_output=True,
            text=True,
            timeout=5,
            check=False,
        )
        return info.returncode == 0
    except (OSError, subprocess.SubprocessError):
        return False


def _stage_job_dir(
    job_dir: Path,
    module_name: str,
    original_c_code: str,
    harness_code: str,
    python_code: str,
    contract: dict[str, Any],
    custom_input: dict[str, float | int] | None = None,
) -> None:
    target_filename = Path(module_name).name
    (job_dir / target_filename).write_text(original_c_code, encoding="utf-8")
    (job_dir / "harness.c").write_text(harness_code, encoding="utf-8")
    (job_dir / "modern.py").write_text(python_code, encoding="utf-8")
    (job_dir / "contract.json").write_text(json.dumps(contract, indent=2), encoding="utf-8")
    if custom_input is not None:
        (job_dir / "custom_input.json").write_text(json.dumps(custom_input), encoding="utf-8")

    # Ensure container non-root UID 1000 can read staged files on POSIX hosts
    try:
        os.chmod(job_dir, 0o755)
        for item in job_dir.iterdir():
            os.chmod(item, 0o644)
    except OSError:
        pass


def _parse_json_stdout(stdout: str, stderr: str, returncode: int) -> dict[str, Any]:
    text = (stdout or "").strip()
    if not text:
        raise RuntimeError(f"Sandbox produced empty stdout (exit {returncode}): {stderr}")
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        # Attempt to recover last JSON object line
        for line in reversed(text.splitlines()):
            line = line.strip()
            if line.startswith("{") and line.endswith("}"):
                return json.loads(line)
        raise RuntimeError(f"Invalid JSON from sandbox (exit {returncode}):\n{text}\n{stderr}")


def _execute_sandbox(
    module_name: str,
    original_c_code: str,
    harness_code: str,
    python_code: str,
    contract: dict[str, Any],
    custom_input: dict[str, float | int] | None = None,
    test_count: int = 2000,
    timeout_sec: int = 15,
    docker_image: str = DEFAULT_DOCKER_IMAGE,
) -> dict[str, Any]:
    started = time.perf_counter()
    use_docker = is_docker_available(docker_image)
    clamped_count = max(50, min(5000, int(test_count)))
    staged_contract = dict(contract)
    staged_contract["test_count"] = clamped_count

    with tempfile.TemporaryDirectory(prefix="verimodern_job_") as tmp_in:
        job_dir = Path(tmp_in)
        _stage_job_dir(
            job_dir=job_dir,
            module_name=module_name,
            original_c_code=original_c_code,
            harness_code=harness_code,
            python_code=python_code,
            contract=staged_contract,
            custom_input=custom_input,
        )

        if use_docker:
            cmd = [
                "docker",
                "run",
                "--rm",
                "--network=none",
                "--read-only",
                "--cap-drop=ALL",
                "--security-opt=no-new-privileges",
                "--tmpfs",
                "/work:rw,exec,nosuid,size=64m",
                "--memory=256m",
                "--cpus=1.0",
                "--pids-limit=64",
                "--user",
                "1000:1000",
                "-v",
                f"{job_dir}:/input:ro",
                docker_image,
                "python3",
                "/runner/verify_batch.py",
            ]
            proc = subprocess.run(
                cmd,
                capture_output=True,
                text=True,
                timeout=timeout_sec,
                check=False,
            )
            result = _parse_json_stdout(proc.stdout, proc.stderr, proc.returncode)
            result["container_mode"] = "docker"
            result.setdefault("execution_mode", "batch")
            result.setdefault("test_count", clamped_count)
        else:
            with tempfile.TemporaryDirectory(prefix="verimodern_work_") as tmp_work:
                env = os.environ.copy()
                env["VERIMODERN_INPUT_DIR"] = str(job_dir)
                env["VERIMODERN_WORK_DIR"] = str(tmp_work)
                proc = subprocess.run(
                    [sys.executable, str(VERIFY_BATCH_SCRIPT)],
                    env=env,
                    capture_output=True,
                    text=True,
                    timeout=timeout_sec,
                    check=False,
                )
                result = _parse_json_stdout(proc.stdout, proc.stderr, proc.returncode)
                result["container_mode"] = "local_fallback"
                result.setdefault("execution_mode", "batch")
                result.setdefault("test_count", clamped_count)

    if "latency_ms" not in result or result["latency_ms"] == 0:
        result["latency_ms"] = round((time.perf_counter() - started) * 1000)
    return result


def run_differential_batch(
    module_name: str,
    original_c_code: str,
    harness_code: str,
    python_code: str,
    contract: dict[str, Any],
    test_count: int = 2000,
    timeout_sec: int = 15,
) -> dict[str, Any]:
    """Run 50-5000 contract-guided differential verification tests in the sandbox."""
    return _execute_sandbox(
        module_name=module_name,
        original_c_code=original_c_code,
        harness_code=harness_code,
        python_code=python_code,
        contract=contract,
        custom_input=None,
        test_count=test_count,
        timeout_sec=timeout_sec,
    )


def run_custom_input(
    module_name: str,
    original_c_code: str,
    harness_code: str,
    python_code: str,
    contract: dict[str, Any],
    inputs: dict[str, float | int],
    timeout_sec: int = 30,
) -> dict[str, Any]:
    """Run a single judge-provided custom input through C and Python 3 in the sandbox."""
    return _execute_sandbox(
        module_name=module_name,
        original_c_code=original_c_code,
        harness_code=harness_code,
        python_code=python_code,
        contract=contract,
        custom_input=inputs,
        timeout_sec=timeout_sec,
    )

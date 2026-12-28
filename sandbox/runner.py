"""
High-level Sandbox Verification Runner (supports 50 to 5,000 batch test cases).
"""

from __future__ import annotations

from typing import Any

from sandbox.runner_client import run_differential_batch


def run_verification(
    harness_c: str,
    python_code: str,
    func_spec: dict[str, Any],
    test_count: int = 2000,
    original_c_code: str | None = None,
) -> dict[str, Any]:
    """
    Execute single-process batch verification inside hardened Docker (or local fallback).
    Clamps test_count to [50, 5000] and enforces a 15-second timeout.
    """
    clamped = max(50, min(5000, int(test_count)))
    module_name = str(func_spec.get("module", "target.c"))
    c_src = original_c_code if original_c_code is not None else str(func_spec.get("c_code", ""))

    try:
        res = run_differential_batch(
            module_name=module_name,
            original_c_code=c_src,
            harness_code=harness_c,
            python_code=python_code,
            contract=func_spec,
            test_count=clamped,
            timeout_sec=15,
        )
    except Exception as exc:
        return {
            "status": "SANDBOX_ERROR",
            "passed": 0,
            "failed": 0,
            "ub_flagged": 0,
            "total": 0,
            "test_count": clamped,
            "gcov_percent": 0.0,
            "failures": [],
            "ub_examples": [],
            "compile_error": str(exc),
            "runtime_ms": 0,
            "execution_mode": "batch",
        }

    res.setdefault("test_count", clamped)
    res.setdefault("execution_mode", "batch")
    return res

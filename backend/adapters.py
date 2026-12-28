"""Fallback adapters around parser and Docker sandbox integrations."""

from __future__ import annotations

from typing import Any


def call_parser(raw_c: str) -> dict[str, Any]:
    try:
        from parser.c_analyzer import analyze_c_source
        contracts = analyze_c_source(raw_c, "uploaded.c")
        return {
            "functions": [
                {
                    "name": item.name,
                    "c_line_range": item.c_line_range,
                    "c_code": item.c_code,
                    "parameters": item.parameters,
                    "side_effects": [
                        {"call": side.call, "line": side.line, "category": side.category}
                        for side in item.side_effects
                    ],
                    "boundary_hints": item.boundary_hints,
                    "scrubbed_secrets": item.scrubbed_secrets,
                    "scrubbed_source": item.scrubbed_source,
                }
                for item in contracts
            ]
        }
    except Exception:
        return {"functions": [], "mock": True}


def call_sandbox(
    raw_c: str,
    harness_c: str,
    py_code: str,
    func_spec: dict[str, Any],
) -> dict[str, Any]:
    try:
        from sandbox.runner_client import run_sandbox_job
        return run_sandbox_job(raw_c, harness_c, py_code, func_spec)
    except Exception as exc:
        return {
            "pass_count": 0,
            "total_tests": 50,
            "gcov_pct": 0.0,
            "counterexample": None,
            "error": str(exc),
        }

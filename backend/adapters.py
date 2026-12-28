"""Adapters connecting backend/ to the merged parser/ and sandbox/ modules."""

from __future__ import annotations

from typing import Any

from parser.analyzer import analyze_c_source
from sandbox.runner import run_verification


def call_parser(raw_c: str) -> dict[str, Any]:
    """Run the merged local C analyzer (scrubber, AST extractor, gate, harness)."""
    analysis = analyze_c_source(raw_c)
    flagged_stubs = analysis.get("flagged_stubs", [])
    redactions = analysis.get("redactions", [])

    normalized_redactions = [
        {
            "identifier": item.get("identifier") or item.get("type", "secret"),
            "placeholder": item.get("placeholder", ""),
            "line": int(item.get("line", 0)),
            "reason": item.get("reason")
            or f"Matched {item.get('type', 'credential')} pattern",
            "type": item.get("type", "secret"),
        }
        for item in redactions
    ]

    functions: list[dict[str, Any]] = []
    for fn in analysis.get("functions", []):
        name = fn["name"]
        side_effects = [
            {
                "call": stub["call"],
                "line": stub["line"],
                "category": stub.get("category", "SIDE_EFFECT"),
            }
            for stub in flagged_stubs
            if stub.get("function") == name
        ]
        functions.append(
            {
                "name": name,
                "return_type": fn.get("return_type", "int"),
                "c_line_range": [fn["start_line"], fn["end_line"]],
                "c_code": fn.get("body", raw_c),
                "parameters": fn.get("params", []),
                "is_pure": bool(fn.get("is_pure", len(side_effects) == 0)),
                "side_effects": side_effects,
                "scrubbed_secrets": normalized_redactions,
                "scrubbed_source": analysis.get("scrubbed_c", raw_c),
            }
        )

    return {
        "scrubbed_c": analysis.get("scrubbed_c", raw_c),
        "redactions": normalized_redactions,
        "flagged_stubs": flagged_stubs,
        "primary_function": analysis.get("primary_function"),
        "harness_c": analysis.get("harness_c", ""),
        "functions": functions,
    }


def call_sandbox(
    harness_c: str,
    py_code: str,
    func_spec: dict[str, Any],
    test_count: int = 50,
) -> dict[str, Any]:
    """Run differential verification inside the hardened Docker sandbox."""
    result = run_verification(harness_c, py_code, func_spec, test_count=test_count)
    failures = result.get("failures", [])
    return {
        "pass_count": int(result.get("passed", 0)),
        "total_tests": int(result.get("total", test_count)),
        "gcov_pct": float(result.get("gcov_percent", 0.0)),
        "gcov_summary": f"Branches executed: {float(result.get('gcov_percent', 0.0)):.2f}%",
        "failures": failures,
        "counterexample": failures[0] if failures else None,
        "compile_error": result.get("compile_error"),
        "latency_ms": int(result.get("runtime_ms", 0)),
    }

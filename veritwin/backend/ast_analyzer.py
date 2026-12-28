"""Real Python AST analyzer, radon complexity/MI calculator, and static security scanner."""

from __future__ import annotations

import ast
from pathlib import Path
from typing import Any

BACKEND_DIR = Path(__file__).resolve().parent
LEGACY_FILE = BACKEND_DIR / "legacy_engine" / "calculate_checkout.py"
MODERN_SERVICE_FILES = sorted((BACKEND_DIR / "modern_engine" / "services").glob("*.py"))


def read_numbered_lines(file_path: Path, start_line: int | None = None, end_line: int | None = None) -> str:
    """Return 1-indexed line-numbered source snippet."""
    lines = file_path.read_text(encoding="utf-8").splitlines()
    s = max(1, start_line or 1)
    e = min(len(lines), end_line or len(lines))
    return "\n".join(f"{idx:4d} | {lines[idx - 1]}" for idx in range(s, e + 1))


def _scan_security_ast(tree: ast.AST) -> dict[str, int]:
    """Count bare excepts, raw f-string SQLi risks, and global mutations via AST."""
    bare_excepts = 0
    sqli_risks = 0
    global_stmts = 0

    for node in ast.walk(tree):
        if isinstance(node, ast.ExceptHandler) and node.type is None:
            bare_excepts += 1
        elif isinstance(node, ast.Global):
            global_stmts += len(node.names)
        elif isinstance(node, ast.Call):
            func = node.func
            if isinstance(func, ast.Attribute) and func.attr == "execute":
                # Check if first arg is an f-string (JoinedStr) or BinOp (%) or .format()
                if node.args:
                    arg0 = node.args[0]
                    if isinstance(arg0, (ast.JoinedStr, ast.BinOp)):
                        sqli_risks += 1
                    elif isinstance(arg0, ast.Name) and arg0.id == "sql":
                        sqli_risks += 1
                    elif isinstance(arg0, ast.Call) and isinstance(arg0.func, ast.Attribute) and arg0.func.attr == "format":
                        sqli_risks += 1

    return {
        "bare_excepts": bare_excepts,
        "sqli_risks": sqli_risks,
        "global_mutations": global_stmts,
        "total_findings": bare_excepts + sqli_risks,
    }


def _compute_file_metrics(file_path: Path) -> dict[str, Any]:
    source = file_path.read_text(encoding="utf-8")
    tree = ast.parse(source)
    loc = len([ln for ln in source.splitlines() if ln.strip() and not ln.strip().startswith("#")])

    try:
        from radon.complexity import cc_visit
        from radon.metrics import mi_visit

        blocks = cc_visit(source)
        max_cc = max((b.complexity for b in blocks), default=1)
        avg_cc = round(sum(b.complexity for b in blocks) / max(len(blocks), 1), 2)
        mi_score = round(float(mi_visit(source, multi=True)), 2)
    except Exception:
        branch_nodes = sum(
            1
            for n in ast.walk(tree)
            if isinstance(n, (ast.If, ast.For, ast.While, ast.ExceptHandler, ast.IfExp))
        )
        max_cc = 1 + branch_nodes
        avg_cc = float(max_cc)
        mi_score = max(10.0, round(100.0 - max_cc * 1.8 - loc * 0.08, 2))

    sec = _scan_security_ast(tree)
    return {
        "file": str(file_path.relative_to(BACKEND_DIR)),
        "loc": loc,
        "max_cyclomatic_complexity": max_cc,
        "avg_cyclomatic_complexity": avg_cc,
        "maintainability_index": mi_score,
        "security": sec,
    }


def compute_static_metrics() -> dict[str, Any]:
    """Compute live static AST, radon complexity, MI, and security metrics for legacy vs modern."""
    legacy_m = _compute_file_metrics(LEGACY_FILE)
    modern_files = [
        _compute_file_metrics(p)
        for p in MODERN_SERVICE_FILES
        if p.name != "__init__.py"
    ]

    modern_loc = sum(m["loc"] for m in modern_files)
    modern_max_cc = max((m["max_cyclomatic_complexity"] for m in modern_files), default=1)
    modern_avg_mi = round(
        sum(m["maintainability_index"] for m in modern_files) / max(len(modern_files), 1),
        2,
    )
    modern_sec_total = sum(m["security"]["total_findings"] for m in modern_files)

    return {
        "legacy": legacy_m,
        "modern": {
            "files": modern_files,
            "loc": modern_loc,
            "max_cyclomatic_complexity": modern_max_cc,
            "maintainability_index": modern_avg_mi,
            "security_findings": modern_sec_total,
        },
        "complexity_reduction_pct": round(
            (1 - modern_max_cc / max(legacy_m["max_cyclomatic_complexity"], 1)) * 100,
            1,
        ),
    }

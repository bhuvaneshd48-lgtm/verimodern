"""
Deterministic Tiered Test Input Generator for VeriModern (50 to 5,000+ cases).

1. Automatic Constant & Boundary Extraction (`extract_boundaries(c_code)`):
   - Extracts numeric literals from `if`, `else if`, `switch`, `case`, and
     arithmetic/comparison expressions in C source.
   - Float boundaries: b - 1.0, b - 0.01, b - 0.005, b, b + 0.005, b + 0.01, b + 1.0
   - Int boundaries: b - 1, b, b + 1
   - Flag/regime-style int params: [0, 1, 2, -1]
2. Smart Cross-Product for Branch Combos (first ~35-40 inputs):
   - Pairs key boundary values (plus shifted deduction offsets like b + 50000.0)
     against every flag/regime value (0, 1, 2) so even Quick (50) hits high gcov.
   - Includes C-vs-Python trap pool (-7, -5, -3, -1, 0, 1, 3, -10, 200000000).
3. Deduplicates & fills remaining slots with deterministic Random(42) fuzzing.
"""

from __future__ import annotations

import itertools
import random
import re
from typing import Any

INT32_MIN_HALF = -1073741824
INT32_MAX_HALF = 1073741823

INT_TRAP_POOL = [
    0, 1, -1, -7, 3, -3, 5, -5, -10, 10,
    25000, 35000, 300000,
    200000000, -200000000,
    INT32_MIN_HALF, INT32_MAX_HALF,
]

FLOAT_TRAP_POOL = [
    0.0, 1.0, -1.0, -7.0, 3.0, -0.5, 0.5,
    30000.0, 50000.0, 99999.99, 99999.995, 100000.0, 100000.005, 100000.01,
    100005.0, 150005.0, 500000.0, 500000.01, 600000.0, 600005.0,
]

FLAG_PARAM_HINTS = ("regime", "mode", "flag", "code", "type", "op", "tier")


def extract_boundaries(c_code: str) -> list[float | int]:
    """
    Scan C source code to extract numeric literals from if/else if/switch/case
    conditions and deduction/comparison expressions.
    """
    if not c_code:
        return []

    # Strip C comments so version numbers or text in comments are ignored
    cleaned = re.sub(r"/\*.*?\*/", " ", c_code, flags=re.DOTALL)
    cleaned = re.sub(r"//[^\n]*", " ", cleaned)

    found: list[float | int] = []
    seen: set[float] = set()

    def _record(token: str) -> None:
        try:
            val: float | int = float(token) if ("." in token or "e" in token.lower()) else int(token)
        except ValueError:
            return
        fv = float(val)
        if fv not in seen:
            seen.add(fv)
            found.append(val)

    # Match numeric literals inside if/else if/while/switch/case or comparisons/arithmetic
    cond_patterns = [
        r"\b(?:if|else\s+if|while|switch)\s*\(([^;{}]+)\)",
        r"\bcase\s+(-?\d+)\s*:",
        r"(?:<=|>=|==|!=|<|>|-|\+)\s*(-?\d+(?:\.\d+)?)",
    ]
    num_re = re.compile(r"(?<![A-Za-z_])(-?\d+(?:\.\d+)?)(?![A-Za-z_\d])")

    for pat in cond_patterns:
        for match in re.finditer(pat, cleaned):
            snippet = match.group(1) if match.lastindex else match.group(0)
            for num_m in num_re.finditer(snippet):
                _record(num_m.group(1))

    return found


def _coerce_for_type(val: float | int, c_type: str) -> float | int:
    if c_type in {"int", "long", "int32_t", "int64_t", "short"}:
        iv = int(round(float(val)))
        return max(-2147483648, min(2147483647, iv))
    return round(float(val), 4)


def _is_flag_param(param: dict[str, Any], all_params: list[dict[str, Any]]) -> bool:
    c_type = param.get("c_type", "int")
    if c_type not in {"int", "long", "short", "int32_t"}:
        return False
    name = str(param.get("name", "")).lower()
    if any(h in name for h in FLAG_PARAM_HINTS):
        return True
    # Also treat secondary int param alongside a float/double param as flag-like
    has_float = any(p.get("c_type") in {"double", "float"} for p in all_params)
    return has_float and len(all_params) >= 2


def _param_tier_values(
    param: dict[str, Any],
    all_params: list[dict[str, Any]],
    boundaries: list[float | int],
) -> list[float | int]:
    c_type = param.get("c_type", "int")
    is_float = c_type in {"double", "float"}
    vals: list[float | int] = []
    seen: set[float] = set()

    def _add(v: float | int) -> None:
        cv = _coerce_for_type(v, c_type)
        fv = float(cv)
        if fv not in seen:
            seen.add(fv)
            vals.append(cv)

    if _is_flag_param(param, all_params):
        for flag_val in (0, 1, 2, -1):
            _add(flag_val)

    # Tier 1: AST / Extracted Boundary Constants
    for b in boundaries:
        fb = float(b)
        if is_float:
            for delta in (-1.0, -0.01, -0.005, 0.0, 0.005, 0.01, 1.0):
                _add(fb + delta)
        else:
            ib = int(round(fb))
            for delta in (-1, 0, 1):
                _add(ib + delta)

    # Tier 2: C-vs-Python Trap Pool
    pool = FLOAT_TRAP_POOL if is_float else INT_TRAP_POOL
    for item in pool:
        _add(item)

    return vals


def generate_test_inputs(func_spec: dict[str, Any], count: int = 2000) -> list[list[float | int]]:
    """
    Generate `count` deterministic tiered test input rows matching func_spec['parameters'].
    Curated boundary + branch-combo inputs are placed first so even Quick (50) hits high gcov.
    """
    count = max(1, min(10000, int(count)))
    params = func_spec.get("parameters", [])
    if not params:
        return []

    source_code = str(func_spec.get("source_code") or func_spec.get("c_code") or "")
    extracted = extract_boundaries(source_code)
    explicit_bounds = list(func_spec.get("boundaries") or func_spec.get("boundary_hints") or [])

    # Merge explicit boundaries + AST/regex extracted boundaries
    boundaries: list[float | int] = []
    b_seen: set[float] = set()
    for b in [*explicit_bounds, *extracted]:
        if float(b) not in b_seen:
            b_seen.add(float(b))
            boundaries.append(b)

    per_param_tiers = [_param_tier_values(p, params, boundaries) for p in params]

    rows: list[list[float | int]] = []
    seen: set[tuple[float, ...]] = set()

    def _push(row: list[float | int]) -> bool:
        if len(rows) >= count:
            return False
        key = tuple(float(x) for x in row)
        if key in seen:
            return False
        seen.add(key)
        rows.append(row)
        return True

    # Smart Cross-Product for Branch Combos (first ~30-40 inputs):
    # 1) If there is a flag/regime param, cross key boundary values (+ shifted deduction offsets) with [0, 1, 2]
    flag_indices = [i for i, p in enumerate(params) if _is_flag_param(p, params)]
    if flag_indices and len(params) >= 2:
        f_idx = flag_indices[0]
        v_idx = 0 if f_idx != 0 else 1
        v_type = params[v_idx].get("c_type", "double")
        f_type = params[f_idx].get("c_type", "int")

        # Detect likely deduction offsets (e.g., 50000.0 in payroll_tax.c)
        offsets = [float(b) for b in boundaries if 1000.0 <= float(b) <= 100000.0]
        key_values: list[float | int] = []
        kv_seen: set[float] = set()

        def _add_kv(val: float | int) -> None:
            cv = _coerce_for_type(val, v_type)
            if float(cv) not in kv_seen:
                kv_seen.add(float(cv))
                key_values.append(cv)

        _add_kv(-1.0)
        _add_kv(0.0)
        for b in boundaries:
            fb = float(b)
            for delta in (-0.005, 0.0, 0.005, 1.0):
                _add_kv(fb + delta)
            for off in offsets[:2]:
                _add_kv(fb + off - 0.005)
                _add_kv(fb + off)
                _add_kv(fb + off + 0.005)
                _add_kv(fb + off + 5.0)
        _add_kv(600005.0)

        for flag_v in (0, 1, 2):
            for kv in key_values[:14]:
                row = [_coerce_for_type(0, p.get("c_type", "int")) for p in params]
                row[v_idx] = kv
                row[f_idx] = _coerce_for_type(flag_v, f_type)
                _push(row)

    # 2) Priority C-vs-Python integer trap pairs for 2+ params (always in top 40)
    if len(params) >= 2:
        t0 = params[0].get("c_type", "int")
        t1 = params[1].get("c_type", "int")
        priority_pairs = [
            (-7, 3), (35000, -7), (25000, 0), (100005, 1),
            (7, -3), (-7, -3), (0, 1), (-1, 1), (10, -3),
            (-5, 3), (-10, 3), (200000000, 0), (-200000000, 0),
        ]
        for a, b in priority_pairs:
            base = [_coerce_for_type(a, t0), _coerce_for_type(b, t1)]
            for extra_p in params[2:]:
                base.append(_coerce_for_type(0, extra_p.get("c_type", "int")))
            _push(base)

    # 3) General Cartesian combinations from Tier 1 + Tier 2
    combo_cap = min(count, max(40, count // 2))
    capped_tiers = [tier[:14] for tier in per_param_tiers]
    for combo in itertools.product(*capped_tiers):
        _push(list(combo))
        if len(rows) >= combo_cap:
            break

    # 4) Tier 3: Seeded Fuzz Fill (random.Random(42))
    rng = random.Random(42)
    attempts = 0
    max_attempts = count * 25
    while len(rows) < count and attempts < max_attempts:
        attempts += 1
        bucket = attempts % 4
        row: list[float | int] = []
        for p in params:
            c_type = p.get("c_type", "int")
            is_float = c_type in {"double", "float"}
            if bucket == 0:
                val = rng.uniform(-50, 50) if is_float else rng.randint(-50, 50)
            elif bucket == 1:
                val = rng.uniform(0, 600000) if is_float else rng.randint(0, 600000)
            elif bucket == 2:
                val = rng.uniform(-10000, 10000) if is_float else rng.randint(-10000, 10000)
            else:
                val = rng.uniform(-1000000, 1000000) if is_float else rng.randint(-1000000, 1000000)
            row.append(_coerce_for_type(val, c_type))
        _push(row)

    return rows


def generate_test_vectors(contract: dict[str, Any], count: int = 2000) -> list[dict[str, float | int]]:
    """Return list of {param_name: value} dicts for verify_batch.py."""
    params = contract.get("parameters", [])
    raw_rows = generate_test_inputs(contract, count=count)
    return [{p["name"]: row[idx] for idx, p in enumerate(params)} for row in raw_rows]

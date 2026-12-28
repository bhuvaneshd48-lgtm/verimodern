"""Contract-guided differential fuzzer for VeriModern."""

from __future__ import annotations

import random
from typing import Any

_INT_TYPES = {"int", "long", "short", "int32_t", "int64_t", "long long"}
_FLOAT_TYPES = {"double", "float"}

_BOUNDARY_SCALARS: list[float] = [
    0,
    1,
    -1,
    -7,
    3,
    -10,
    99999.99,
    100000.00,
    100000.01,
    1e6,
]


def _coerce_value(val: float | int, param_type: str) -> int | float:
    """Coerce a numeric value to the target C parameter type."""
    normalized = param_type.strip().lower()
    if normalized in _FLOAT_TYPES:
        return round(float(val), 6)
    return int(round(float(val))) if abs(float(val) - round(float(val))) < 1e-9 else int(val)


def _random_value(rng: random.Random, param_type: str, bucket: int) -> int | float:
    """Generate a deterministic pseudo-random value across negative, zero, near-boundary, and large ranges."""
    normalized = param_type.strip().lower()
    is_float = normalized in _FLOAT_TYPES

    if bucket == 0:
        # Negative values
        val = rng.uniform(-1000.0, -1.0) if is_float else rng.randint(-1000, -1)
    elif bucket == 1:
        # Near-boundary values around 0 and 100000
        anchor = rng.choice([0.0, 100000.0, -7.0, 3.0])
        delta = rng.uniform(-5.0, 5.0) if is_float else rng.randint(-5, 5)
        val = anchor + delta
    elif bucket == 2:
        # Moderate positive values
        val = rng.uniform(1.0, 500.0) if is_float else rng.randint(1, 500)
    else:
        # Large values
        val = rng.uniform(10000.0, 1000000.0) if is_float else rng.randint(10000, 1000000)

    return _coerce_value(val, param_type)


def generate_test_inputs(func_spec: dict[str, Any], count: int = 50) -> list[list[Any]]:
    """Generate deduplicated, boundary-prioritized test input tuples for func_spec."""
    if count <= 0:
        return []

    params = func_spec.get("params", [])
    if not params:
        return [[]]

    param_types = [str(p.get("type", "int")) for p in params]
    arity = len(param_types)

    seen: set[tuple[Any, ...]] = set()
    cases: list[list[Any]] = []

    def _add_case(candidate: list[Any]) -> None:
        if len(cases) >= count or len(candidate) != arity:
            return
        key = tuple(candidate)
        if key not in seen:
            seen.add(key)
            cases.append(candidate)

    # 1. Curated uniform boundary cases
    for scalar in _BOUNDARY_SCALARS:
        _add_case([_coerce_value(scalar, ptype) for ptype in param_types])

    # 2. Cross-parameter boundary pairs (e.g. (-7, 3), (100000.00, 1), (-10, 3))
    if arity > 1:
        shifted_pairs = [
            [-7, 3],
            [-10, 3],
            [100000.00, 1],
            [99999.99, 1],
            [100000.01, 1],
            [0, 1],
            [-1, 3],
            [1e6, 2],
        ]
        for pair in shifted_pairs:
            row = [_coerce_value(pair[i % len(pair)], param_types[i]) for i in range(arity)]
            _add_case(row)

    # 3. Deterministic seeded RNG to fill up to `count`
    rng = random.Random(42)
    attempts = 0
    max_attempts = max(count * 20, 500)
    while len(cases) < count and attempts < max_attempts:
        bucket = attempts % 4
        row = [_random_value(rng, ptype, bucket) for ptype in param_types]
        _add_case(row)
        attempts += 1

    return cases

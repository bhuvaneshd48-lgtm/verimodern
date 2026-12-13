"""
VeriModern Explicit C-to-Python Semantic Runtime Helpers (sandbox/c_runtime_helpers.py).

Eliminates silent C-vs-Python semantic mismatches by providing:
  - Fixed-width integer wrappers (int8..uint64) with authentic two's-complement wrap-around
  - C99/C11 truncating division c_div(a, b) and signed remainder c_mod(a, b)
  - C half-away-from-zero rounding c_round(x) (matching floor(x + 0.5) / ceil(x - 0.5))
  - C-compatible printf scalar formatting helpers
"""

from __future__ import annotations

import math


def _wrap_signed(value: int, bits: int) -> int:
    mask = (1 << bits) - 1
    wrapped = int(value) & mask
    sign_bit = 1 << (bits - 1)
    if wrapped & sign_bit:
        return wrapped - (1 << bits)
    return wrapped


def _wrap_unsigned(value: int, bits: int) -> int:
    return int(value) & ((1 << bits) - 1)


def int8(value: int) -> int:
    return _wrap_signed(value, 8)


def uint8(value: int) -> int:
    return _wrap_unsigned(value, 8)


def int16(value: int) -> int:
    return _wrap_signed(value, 16)


def uint16(value: int) -> int:
    return _wrap_unsigned(value, 16)


def int32(value: int) -> int:
    return _wrap_signed(value, 32)


def uint32(value: int) -> int:
    return _wrap_unsigned(value, 32)


def int64(value: int) -> int:
    return _wrap_signed(value, 64)


def uint64(value: int) -> int:
    return _wrap_unsigned(value, 64)


def c_div(a: int, b: int) -> int:
    """C99/C11 integer division truncating toward zero (e.g. c_div(-7, 3) == -2)."""
    if b == 0:
        raise ZeroDivisionError("C integer division by zero")
    return int(a / b)


def c_mod(a: int, b: int) -> int:
    """C99/C11 signed remainder keeping dividend sign (e.g. c_mod(-7, 5) == -2)."""
    if b == 0:
        raise ZeroDivisionError("C integer modulo by zero")
    return int(math.fmod(a, b))


def c_round(x: float) -> float:
    """C half-away-from-zero rounding (unlike Python banker's round())."""
    fx = float(x)
    if fx >= 0.0:
        return float(math.floor(fx + 0.5))
    return float(math.ceil(fx - 0.5))


def c_fmt_double(x: float, precision: int = 6) -> str:
    return f"{float(x):.{precision}f}"


def c_fmt_int(x: int) -> str:
    return str(int(x))

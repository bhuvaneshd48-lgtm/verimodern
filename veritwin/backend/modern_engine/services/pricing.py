"""Subtotal and SuperCoins loyalty pricing service."""

from __future__ import annotations

from decimal import Decimal, ROUND_HALF_UP
from typing import Iterable

from schemas import CartItemInput

TWO_DP = Decimal("0.01")


def q2(value: Decimal) -> Decimal:
    return value.quantize(TWO_DP, rounding=ROUND_HALF_UP)


def compute_subtotal(items: Iterable[CartItemInput]) -> Decimal:
    """Compute exact cart subtotal using Decimal currency math."""
    total = Decimal("0.00")
    for item in items:
        if item.qty < 0 or item.unit_price < 0:
            raise ValueError("Item quantity and unit_price must be non-negative")
        total += Decimal(str(item.unit_price)) * Decimal(item.qty)
    return q2(total)


def compute_supercoins_discount(
    subtotal: Decimal,
    post_discount_subtotal: Decimal,
    use_supercoins: bool,
    balance: int,
) -> Decimal:
    """Cap SuperCoins redemption at 5% of cart subtotal."""
    if not use_supercoins or balance <= 0 or post_discount_subtotal <= Decimal("0.00"):
        return Decimal("0.00")
    max_allowed = q2(subtotal * Decimal("0.05"))
    capped = min(Decimal(balance), max_allowed, post_discount_subtotal)
    return q2(capped)

"""Tiered GST slab calculation service."""

from __future__ import annotations

from decimal import Decimal
from typing import Iterable

from schemas import CartItemInput
from modern_engine.services.pricing import q2


def compute_gst_total(
    items: Iterable[CartItemInput],
    subtotal: Decimal,
    taxable_subtotal: Decimal,
) -> Decimal:
    """Apply tiered GST slabs (5% < 1000, 12% 1000-4999, 18% >= 5000)."""
    if subtotal <= Decimal("0.00"):
        return Decimal("0.00")

    discount_ratio = taxable_subtotal / subtotal
    gst_total = Decimal("0.00")
    for item in items:
        price = Decimal(str(item.unit_price))
        line_taxable = (price * Decimal(item.qty)) * discount_ratio
        if price < Decimal("1000"):
            rate = Decimal("0.05")
        elif price < Decimal("5000"):
            rate = Decimal("0.12")
        else:
            rate = Decimal("0.18")
        gst_total += line_taxable * rate
    return q2(gst_total)

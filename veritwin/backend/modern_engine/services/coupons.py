"""Coupon and stacked bank-offer service."""

from __future__ import annotations

from decimal import Decimal

from modern_engine.services.pricing import q2

FESTIVE_EXPIRY_UTC = "2026-10-15T23:59:59Z"


def compute_discounts(
    subtotal: Decimal,
    coupons: list[str],
    checkout_timestamp: str,
) -> tuple[Decimal, Decimal]:
    """Return (festive_discount, bank_discount) in exact Decimal."""
    normalized = {c.upper().strip() for c in coupons}

    festive = Decimal("0.00")
    if "BBD20" in normalized and checkout_timestamp < FESTIVE_EXPIRY_UTC:
        festive = min(q2(subtotal * Decimal("0.20")), Decimal("1500.00"))

    after_festive = max(Decimal("0.00"), subtotal - festive)

    # Rule 3 (Verified): Apply 10% HDFC10 on `after_festive`, capped at ₹1,000.00
    bank = Decimal("0.00")
    if "HDFC10" in normalized:
        bank = min(q2(after_festive * Decimal("0.10")), Decimal("1000.00"))

    return festive, bank

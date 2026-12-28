"""Shipping cutoff and COD eligibility policy service."""

from __future__ import annotations

from decimal import Decimal

SERVICEABLE_PINCODES = {"560064", "560001", "560038", "110001", "400001", "700001", "600001"}


def compute_shipping_fee(post_discount_subtotal: Decimal) -> Decimal:
    """Free shipping if post-discount subtotal >= 499, else 49."""
    if post_discount_subtotal >= Decimal("499.00"):
        return Decimal("0.00")
    return Decimal("49.00")


def is_cod_eligible(payable_total: Decimal, pincode: str) -> bool:
    """Block COD if payable total > 10,000 or pincode is not serviceable."""
    pin = pincode.strip()
    if len(pin) != 6 or not pin.isdigit():
        raise ValueError(f"Invalid 6-digit pincode: {pincode!r}")
    return payable_total <= Decimal("10000.00") and pin in SERVICEABLE_PINCODES

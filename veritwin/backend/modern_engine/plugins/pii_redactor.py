"""Day-2 Plugin 2: PII Redaction Middleware."""

from __future__ import annotations

import re
from typing import Any

from schemas import CheckoutPayload


def _mask_phone(phone: str) -> str:
    digits = re.sub(r"\D", "", phone)
    if len(digits) < 4:
        return "***"
    return f"***-***-{digits[-4:]}"


def _mask_email(email: str) -> str:
    if "@" not in email:
        return "***"
    local, domain = email.split("@", 1)
    prefix = local[:2] if len(local) >= 2 else local[:1]
    return f"{prefix}***@{domain}"


def redact_customer_pii(payload: CheckoutPayload) -> dict[str, Any]:
    """Mask customer phone, email, and street address for logs & audit certificates."""
    return {
        "pii_redacted": True,
        "customer_name": payload.customer_name,
        "customer_phone": _mask_phone(payload.customer_phone),
        "customer_email": _mask_email(payload.customer_email),
        "shipping_address": "[REDACTED_ADDRESS]",
    }

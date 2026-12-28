"""Day-2 Plugin 3: Async Invoice & Webhook Dispatcher."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

INVOICE_DISPATCH_LOG: list[dict[str, Any]] = []


def build_invoice_receipt(order_id: str, payable_total: float, payment_method: str) -> dict[str, Any]:
    return {
        "invoice_id": f"INV-{order_id}",
        "order_id": order_id,
        "payable_total": payable_total,
        "payment_method": payment_method,
        "dispatched_at_utc": datetime.now(timezone.utc).isoformat(),
        "webhook_status": "QUEUED_ASYNC",
    }


def dispatch_async_invoice(order_id: str, payable_total: float, payment_method: str) -> None:
    """BackgroundTask target that logs async invoice generation with zero checkout latency."""
    receipt = build_invoice_receipt(order_id, payable_total, payment_method)
    INVOICE_DISPATCH_LOG.append(receipt)
    if len(INVOICE_DISPATCH_LOG) > 50:
        del INVOICE_DISPATCH_LOG[:-50]

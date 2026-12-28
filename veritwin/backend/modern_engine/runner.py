"""ShopModern v2: Modular checkout runner with isolated Day-2 plugins."""

from __future__ import annotations

import uuid
from decimal import Decimal
from typing import Any

from fastapi import BackgroundTasks

from schemas import CheckoutPayload, PluginConfig
from modern_engine.services import coupons as coupon_svc
from modern_engine.services.pricing import compute_subtotal, compute_supercoins_discount, q2
from modern_engine.services.tax import compute_gst_total
from modern_engine.services.shipping import compute_shipping_fee, is_cod_eligible
from modern_engine.services.order_repo import persist_order
from modern_engine.plugins.fraud_scorer import score_checkout_risk
from modern_engine.plugins.pii_redactor import redact_customer_pii
from modern_engine.plugins.async_invoice import dispatch_async_invoice


def run_modern_checkout(
    payload_dict: dict[str, Any],
    plugin_config: PluginConfig | None = None,
    persist: bool = True,
    background_tasks: BackgroundTasks | None = None,
) -> dict[str, Any]:
    """Execute clean ShopModern v2 checkout pipeline + Day-2 plugins."""
    plugins = plugin_config or PluginConfig()
    payload = CheckoutPayload.model_validate(payload_dict)
    oid = payload.order_id or f"MOD-{uuid.uuid4().hex[:8].upper()}"

    if not payload.items:
        return {
            "order_id": oid,
            "status": "EMPTY",
            "subtotal": 0.0,
            "festive_discount": 0.0,
            "bank_discount": 0.0,
            "supercoins_discount": 0.0,
            "gst_total": 0.0,
            "shipping_fee": 0.0,
            "payable_total": 0.0,
            "cod_eligible": True,
            "plugin_metadata": {},
        }

    subtotal = compute_subtotal(payload.items)
    festive_discount, bank_discount = coupon_svc.compute_discounts(
        subtotal, payload.coupons, payload.checkout_timestamp
    )
    post_discount_sub = max(Decimal("0.00"), subtotal - festive_discount - bank_discount)
    supercoins_discount = compute_supercoins_discount(
        subtotal, post_discount_sub, payload.use_supercoins, payload.supercoins_balance
    )
    taxable_sub = max(Decimal("0.00"), post_discount_sub - supercoins_discount)
    gst_total = compute_gst_total(payload.items, subtotal, taxable_sub)
    shipping_fee = compute_shipping_fee(post_discount_sub)
    payable_total = q2(taxable_sub + gst_total + shipping_fee)
    cod_eligible = is_cod_eligible(payable_total, payload.pincode)

    plugin_meta: dict[str, Any] = {}
    if plugins.fraud_scorer_enabled:
        plugin_meta["fraud"] = score_checkout_risk(payload, float(payable_total))
    if plugins.pii_redactor_enabled:
        plugin_meta["pii"] = redact_customer_pii(payload)
    if plugins.async_invoice_enabled:
        if background_tasks is not None:
            background_tasks.add_task(
                dispatch_async_invoice, oid, float(payable_total), payload.payment_method
            )
        plugin_meta["invoice"] = {
            "invoice_id": f"INV-{oid}",
            "status": "Async Invoice Queued",
        }

    if payload.payment_method == "COD" and not cod_eligible:
        return {
            "order_id": oid,
            "status": "COD_BLOCKED",
            "http_status": 400,
            "error_detail": "Cash on Delivery unavailable for order total > ₹10,000 or unserviceable pincode.",
            "subtotal": float(subtotal),
            "festive_discount": float(festive_discount),
            "bank_discount": float(bank_discount),
            "supercoins_discount": float(supercoins_discount),
            "gst_total": float(gst_total),
            "shipping_fee": float(shipping_fee),
            "payable_total": float(payable_total),
            "cod_eligible": False,
            "plugin_metadata": plugin_meta,
        }

    if persist:
        persist_order(
            oid,
            payload.customer_name,
            float(payable_total),
            payload.payment_method,
            payload.pincode,
        )

    return {
        "order_id": oid,
        "status": "PLACED",
        "subtotal": float(subtotal),
        "festive_discount": float(festive_discount),
        "bank_discount": float(bank_discount),
        "supercoins_discount": float(supercoins_discount),
        "gst_total": float(gst_total),
        "shipping_fee": float(shipping_fee),
        "payable_total": float(payable_total),
        "cod_eligible": cod_eligible,
        "plugin_metadata": plugin_meta,
    }

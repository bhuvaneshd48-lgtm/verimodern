"""Day-2 Plugin 1: AI Coupon-Abuse & Fraud Scorer."""

from __future__ import annotations

from typing import Any

from schemas import CheckoutPayload


def score_checkout_risk(payload: CheckoutPayload, payable_total: float) -> dict[str, Any]:
    """Score checkout anomaly risk (0-100) without touching core pricing parity."""
    score = 8
    reasons: list[str] = []
    coupons = {c.upper().strip() for c in payload.coupons}

    if "BBD20" in coupons and "HDFC10" in coupons:
        score += 18
        reasons.append("Stacked max-cap promotional coupons")
    if payload.payment_method == "COD" and payable_total > 5000:
        score += 24
        reasons.append("High-value COD order")
    if "EXPIRED19" in coupons:
        score += 32
        reasons.append("Expired coupon probe detected")
    if payload.use_supercoins and payload.supercoins_balance >= 500:
        score += 6

    score = min(100, score)
    level = "Low" if score < 35 else "Medium" if score < 70 else "High"
    return {
        "risk_score": score,
        "risk_level": level,
        "risk_badge": f"Fraud Risk: {score}/100 {level}",
        "signals": reasons or ["Normal order velocity"],
    }

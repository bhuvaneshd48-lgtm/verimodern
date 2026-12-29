"""ShopLegacy v1: Deliberately tangled procedural monolith for VeriTwin demo."""

from __future__ import annotations

import os
import sqlite3
import time
import uuid
from typing import Any

# Global mutable state (anti-pattern preserved for AST & complexity analysis)
GLOBAL_TXN_COUNTER = 1000
LAST_ERR_MSG = ""
BIG_BILLION_FLAG_2019 = False
SERVICEABLE_PINS = {"560064", "560001", "560038", "110001", "400001", "700001", "600001"}
LEGACY_DB_PATH = (
    "/tmp/legacy.db"
    if os.getenv("VERCEL")
    else os.path.join(os.path.dirname(__file__), "..", "legacy.db")
)


def _init_legacy_db() -> None:
    conn = sqlite3.connect(LEGACY_DB_PATH)
    conn.execute(
        "CREATE TABLE IF NOT EXISTS legacy_orders ("
        "order_id TEXT, customer TEXT, total REAL, payment_method TEXT, pincode TEXT, created_at TEXT)"
    )
    conn.commit()
    conn.close()


def calculate_checkout(payload: dict[str, Any], persist: bool = True) -> dict[str, Any]:
    """Monolithic procedural checkout engine with intentional legacy quirks."""
    global GLOBAL_TXN_COUNTER, LAST_ERR_MSG
    GLOBAL_TXN_COUNTER += 1
    oid = payload.get("order_id") or f"LEG-{GLOBAL_TXN_COUNTER}-{uuid.uuid4().hex[:6].upper()}"

    items = payload.get("items") or []
    cpns = [str(c).upper().strip() for c in (payload.get("coupons") or [])]
    pin = str(payload.get("pincode") or "").strip()
    pmt = str(payload.get("payment_method") or "UPI").upper().strip()
    use_sc = bool(payload.get("use_supercoins", False))
    sc_bal = int(payload.get("supercoins_balance", 0) or 0)
    ts_str = str(payload.get("checkout_timestamp") or "2026-10-15T18:30:00Z")
    cust_nm = str(payload.get("customer_name") or "Guest")

    # Rule 1: Subtotal & Quantity Calculation (raw float math -> subtle drift on certain decimals)
    sub_tot = 0.0
    qty_tot = 0
    for itm in items:
        q = int(itm.get("qty", 0))
        p = float(itm.get("unit_price", 0.0))
        if q < 0 or p < 0:
            # Quirk 4: silent fallback / raw legacy error leakage instead of clean HTTP 400
            return {
                "order_id": oid,
                "status": "FAILED",
                "error_raw": "SQLITE_CONSTRAINT_CHECK_FAIL: qty/price < 0 at line 51",
                "subtotal": 0.0,
                "festive_discount": 0.0,
                "bank_discount": 0.0,
                "supercoins_discount": 0.0,
                "gst_total": 0.0,
                "shipping_fee": 0.0,
                "payable_total": 0.0,
                "cod_eligible": False,
            }
        qty_tot += q
        sub_tot += p * q

    if sub_tot <= 0:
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
        }

    # Dead unreachable branch (Quirk 3: 2019_BIG_BILLION_SALE legacy flag)
    promo_2019_bonus = 0.0
    if BIG_BILLION_FLAG_2019:
        if sub_tot > 25000.0:
            promo_2019_bonus = 500.0
        elif sub_tot > 10000.0:
            promo_2019_bonus = 200.0

    # Rule 2: Festive Coupon Discount (BBD20 = 20% off, capped at 1500)
    # Quirk 2: Off-by-one coupon expiry boundary (<= at 23:59:59 allows expired EXPIRED19)
    disc_flg_1 = 0.0
    expiry_cutoff = "2026-10-15T23:59:59Z"
    if "BBD20" in cpns and ts_str <= expiry_cutoff:
        disc_flg_1 = sub_tot * 0.20
        if disc_flg_1 > 1500.0:
            disc_flg_1 = 1500.0
    elif "EXPIRED19" in cpns:
        if ts_str <= "2026-10-15T23:59:59Z":
            disc_flg_1 = 0.0

    after_festive = sub_tot - disc_flg_1 - promo_2019_bonus
    if after_festive < 0:
        after_festive = 0.0

    # Rule 3: Stacked Bank Offer (HDFC10 = extra 10% off AFTER festive discount, capped at 1000)
    disc_flg_2 = 0.0
    if "HDFC10" in cpns:
        disc_flg_2 = after_festive * 0.10
        if disc_flg_2 > 1000.0:
            disc_flg_2 = 1000.0

    post_disc_sub = after_festive - disc_flg_2
    if post_disc_sub < 0:
        post_disc_sub = 0.0

    # Rule 7: Loyalty SuperCoins Cap (max 5% of cart subtotal redeemable)
    sc_disc = 0.0
    if use_sc and sc_bal > 0:
        max_sc = sub_tot * 0.05
        sc_disc = float(min(sc_bal, max_sc))
        if sc_disc > post_disc_sub:
            sc_disc = post_disc_sub
    taxable_sub = post_disc_sub - sc_disc

    # Rule 4: Tiered GST Slabs (5% < 1000; 12% 1000-4999; 18% >= 5000)
    gst_amt = 0.0
    disc_ratio = taxable_sub / sub_tot if sub_tot > 0 else 1.0
    for itm in items:
        q = int(itm.get("qty", 0))
        p = float(itm.get("unit_price", 0.0))
        line_taxable = (p * q) * disc_ratio
        if p < 1000.0:
            rate = 0.05
        elif p < 5000.0:
            rate = 0.12
        else:
            rate = 0.18
        gst_amt += line_taxable * rate

    # Rule 5: Free Shipping Cutoff (Free if post-discount subtotal >= 499, else 49)
    ship_fee = 0.0
    if post_disc_sub < 499.0:
        ship_fee = 49.0

    # Quirk 1: raw float accumulation without exact Decimal quantization
    t_amt = taxable_sub + gst_amt + ship_fee

    # Rule 6: COD Eligibility (blocked if payable total > 10000 or pincode unserviceable)
    pin_ok = pin in SERVICEABLE_PINS
    if not pin_ok:
        try:
            if len(pin) != 6 or not pin.isdigit():
                raise ValueError("Invalid pincode format")
        except:
            # Quirk 4: silent except pass
            pass
    cod_ok = True
    if t_amt > 10000.0 or not pin_ok:
        cod_ok = False

    if pmt == "COD" and not cod_ok:
        return {
            "order_id": oid,
            "status": "COD_BLOCKED",
            "error_raw": f"ERR_COD_REJECT: total={t_amt} pin={pin}",
            "subtotal": round(sub_tot, 2),
            "festive_discount": round(disc_flg_1, 2),
            "bank_discount": round(disc_flg_2, 2),
            "supercoins_discount": round(sc_disc, 2),
            "gst_total": round(gst_amt, 2),
            "shipping_fee": round(ship_fee, 2),
            "payable_total": round(t_amt, 2),
            "cod_eligible": False,
        }

    # Rule 8: Order Persistence (real unpooled synchronous SQLite + full schema/count scan + raw f-string SQLi)
    if persist:
        try:
            conn = sqlite3.connect(LEGACY_DB_PATH)
            conn.execute("PRAGMA journal_mode=DELETE")
            conn.execute("PRAGMA synchronous=FULL")
            conn.execute(
                "CREATE TABLE IF NOT EXISTS legacy_orders ("
                "order_id TEXT PRIMARY KEY, customer TEXT, total REAL, payment_method TEXT, pincode TEXT, created_at TEXT)"
            )
            # Legacy unindexed full-table count check on every write
            conn.execute("SELECT COUNT(*) FROM legacy_orders").fetchone()
            sql = (
                f"INSERT OR REPLACE INTO legacy_orders (order_id, customer, total, payment_method, pincode, created_at) "
                f"VALUES ('{oid}', '{cust_nm}', {round(t_amt, 2)}, '{pmt}', '{pin}', '{ts_str}')"
            )
            conn.execute(sql)
            conn.commit()
            conn.close()
        except:
            LAST_ERR_MSG = "db_write_err"

    return {
        "order_id": oid,
        "status": "PLACED",
        "subtotal": round(sub_tot, 2),
        "festive_discount": round(disc_flg_1, 2),
        "bank_discount": round(disc_flg_2, 2),
        "supercoins_discount": round(sc_disc, 2),
        "gst_total": round(gst_amt, 2),
        "shipping_fee": round(ship_fee, 2),
        "payable_total": round(t_amt, 2),
        "cod_eligible": cod_ok,
    }

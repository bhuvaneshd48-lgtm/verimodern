"""Parameterized SQLite order repository."""

from __future__ import annotations

import os
import sqlite3
from datetime import datetime, timezone

MODERN_DB_PATH = os.path.join(os.path.dirname(__file__), "..", "..", "modern.db")


def _ensure_table() -> sqlite3.Connection:
    conn = sqlite3.connect(MODERN_DB_PATH)
    conn.execute(
        "CREATE TABLE IF NOT EXISTS modern_orders ("
        "order_id TEXT PRIMARY KEY, customer TEXT, total REAL, payment_method TEXT, pincode TEXT, created_at TEXT)"
    )
    return conn


def persist_order(
    order_id: str,
    customer_name: str,
    payable_total: float,
    payment_method: str,
    pincode: str,
) -> None:
    """Persist order using parameterized SQLite query and explicit UTC timestamp."""
    conn = _ensure_table()
    try:
        utc_now = datetime.now(timezone.utc).isoformat()
        conn.execute(
            "INSERT OR REPLACE INTO modern_orders (order_id, customer, total, payment_method, pincode, created_at) "
            "VALUES (?, ?, ?, ?, ?, ?)",
            (order_id, customer_name, payable_total, payment_method, pincode, utc_now),
        )
        conn.commit()
    finally:
        conn.close()

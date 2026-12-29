"""Persistent WAL-mode pooled SQLite order repository."""

from __future__ import annotations

import os
import sqlite3
import threading
from datetime import datetime, timezone

MODERN_DB_PATH = (
    "/tmp/modern.db"
    if os.getenv("VERCEL")
    else os.path.join(os.path.dirname(__file__), "..", "..", "modern.db")
)

_DB_LOCK = threading.Lock()
_SHARED_CONN: sqlite3.Connection | None = None


def _get_pooled_connection() -> sqlite3.Connection:
    """Lazily initialize schema once and reuse a persistent WAL-mode connection."""
    global _SHARED_CONN
    if _SHARED_CONN is not None:
        return _SHARED_CONN

    conn = sqlite3.connect(MODERN_DB_PATH, check_same_thread=False)
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA synchronous=NORMAL")
    conn.execute("PRAGMA temp_store=MEMORY")
    conn.execute("PRAGMA cache_size=-8000")
    conn.execute(
        "CREATE TABLE IF NOT EXISTS modern_orders ("
        "order_id TEXT PRIMARY KEY, customer TEXT, total REAL, payment_method TEXT, pincode TEXT, created_at TEXT)"
    )
    conn.commit()
    _SHARED_CONN = conn
    return conn


def persist_order(
    order_id: str,
    customer_name: str,
    payable_total: float,
    payment_method: str,
    pincode: str,
) -> None:
    """Persist order via persistent WAL connection and parameterized SQL query."""
    utc_now = datetime.now(timezone.utc).isoformat()
    with _DB_LOCK:
        conn = _get_pooled_connection()
        conn.execute(
            "INSERT OR REPLACE INTO modern_orders (order_id, customer, total, payment_method, pincode, created_at) "
            "VALUES (?, ?, ?, ?, ?, ?)",
            (order_id, customer_name, payable_total, payment_method, pincode, utc_now),
        )
        conn.commit()

"""Pytest verification suite for VeriTwin backend engines, harness, and repair."""

from __future__ import annotations

import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from ast_analyzer import compute_static_metrics
from diff_harness import run_differential_harness, run_load_test
from gemini_pipeline import COUPONS_FILE, repair_modern_service
from schemas import PluginConfig


def test_static_metrics_real() -> None:
    metrics = compute_static_metrics()
    assert metrics["legacy"]["max_cyclomatic_complexity"] > metrics["modern"]["max_cyclomatic_complexity"]
    assert metrics["legacy"]["security"]["total_findings"] >= 2
    assert metrics["modern"]["security_findings"] == 0


def test_seeded_bug_detected_and_repaired() -> None:
    from gemini_pipeline import reset_demo_bug

    original_coupons = COUPONS_FILE.read_text(encoding="utf-8")
    try:
        reset_demo_bug()
        before = run_differential_harness(PluginConfig())
        assert before["mismatches"] > 0

        repair_modern_service("BANK_OFFER_03", use_live_gemini=False)
        after = run_differential_harness(PluginConfig())
        assert after["mismatches"] == 0
        assert after["parity_pct"] == 100.0
    finally:
        # Restore seeded state so demo starts with live repairable bug
        COUPONS_FILE.write_text(original_coupons, encoding="utf-8")
        reset_demo_bug()


def test_load_test_real() -> None:
    res = run_load_test(40, PluginConfig())
    assert res.total_requests == 40
    assert res.legacy_rps > 0
    assert res.modern_rps > 0


def test_reset_demo_bug_endpoint_idempotent() -> None:
    from fastapi.testclient import TestClient
    from main import app

    client = TestClient(app)

    # First repair so modern engine reaches 100% parity
    repair_modern_service("BANK_OFFER_03", use_live_gemini=False)
    repaired = run_differential_harness(PluginConfig())
    assert repaired["mismatches"] == 0
    assert repaired["parity_pct"] == 100.0

    # Reset via POST /api/demo/reset-bug (call twice to prove idempotency)
    for _ in range(2):
        resp = client.post("/api/demo/reset-bug")
        assert resp.status_code == 200
        body = resp.json()
        assert body["mismatch_count"] > 0
        assert body["parity_pct"] < 100.0
        bank_node = next(
            n for n in body["graph"]["nodes"] if n["id"] == "mod-BANK_OFFER_03"
        )
        assert bank_node["data"]["parity_status"] == "crimson"

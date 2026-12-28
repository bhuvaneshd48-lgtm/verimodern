"""
VeriModern Automated End-to-End Verification Suite (backend/tests/test_e2e_verimodern.py).

Covers all 7 Phase 3 verification checks:
  1. GET /health and POST /api/analyze with use_regression_fixture=true
  2. Local secret scrubbing (sk_live_verimodern_secret_9912 never leaks to translation payload)
  3. Differential mismatch catch on payroll_tax.c & ledger_modulo.c -> bounded auto-repair -> verified
  4. legacy_io_audit.c flagged upfront as MANUAL_STUB_REQUIRED
  5. POST /api/run-custom-input returning matching C and Python outputs
  6. Ed25519 proof valid on intact manifest and rejected on 1-byte tamper via POST /api/verify-proof
  7. Multi-file repo batch ingestion via POST /api/ingest-repo (demo + zip)

Run with:
  pytest backend/tests/test_e2e_verimodern.py -v
"""

from __future__ import annotations

import io
import json
import sys
import zipfile
from pathlib import Path
from unittest.mock import patch

import pytest

ROOT_DIR = Path(__file__).resolve().parent.parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from fastapi.testclient import TestClient

from backend.main import app
from backend.signing import build_and_sign_manifest
from parser import analyze_c_module, scrub_secrets
from sandbox.verify_batch import generate_test_vectors, outputs_match

SAMPLES_DIR = ROOT_DIR / "samples"
MOCK_PATH = ROOT_DIR / "contracts" / "mock_api_response.json"
client = TestClient(app)


def test_1_health_and_regression_fixture():
    resp = client.get("/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "ok"
    assert "model" in body

    expected_modules = json.loads(MOCK_PATH.read_text(encoding="utf-8"))["modules"]
    for mod_name in ("payroll_tax.c", "ledger_modulo.c", "legacy_io_audit.c"):
        r = client.post(
            "/api/analyze",
            json={"module_name": mod_name, "use_regression_fixture": True},
        )
        assert r.status_code == 200
        data = r.json()
        assert data["source"] == "regression_fixture"
        assert data["module"] == mod_name
        assert data["status"] == expected_modules[mod_name]["status"]


def test_2_secret_scrubbing_never_leaks_to_llm():
    secret = "sk_live_verimodern_secret_9912"
    raw_c = f'''#include <stdio.h>
#define STRIPE_API_KEY "{secret}"
int add_one(int x) {{ return x + 1; }}
'''
    scrubbed, findings = scrub_secrets(raw_c)
    assert secret not in scrubbed
    assert "__REDACTED_SECRET_1__" in scrubbed
    assert secret in raw_c  # original stays untouched locally
    assert len(findings) == 1
    assert findings[0].identifier == "STRIPE_API_KEY"

    analysis = analyze_c_module(raw_c, module_name="secret_test.c")
    assert secret not in analysis.scrubbed_c_code
    assert secret in analysis.original_c_code


def test_3_differential_mismatch_and_repair_vectors():
    payroll_contract = json.loads((ROOT_DIR / "contracts" / "input_contract.schema.json").read_text(encoding="utf-8"))
    payroll_contract["return_type"] = "double"
    p_vecs = generate_test_vectors(payroll_contract, min_cases=50)
    assert len(p_vecs) >= 50
    assert any(v["gross_salary"] == 99999.99 for v in p_vecs)
    assert any(v["gross_salary"] == 100005.0 for v in p_vecs)
    # Catch banker's rounding (2500.0) vs C half-away-from-zero (2501.0)
    assert not outputs_match("2501.000000", 2500.0, "double")
    assert outputs_match("2501.000000", 2501.0, "double")

    ledger_contract = {
        "parameters": [
            {"name": "delta_amount", "c_type": "int", "min": -1000, "max": 1000},
            {"name": "num_buckets", "c_type": "int", "min": 0, "max": 1000},
        ],
        "boundary_hints": [0, -1, 1],
    }
    l_vecs = generate_test_vectors(ledger_contract, min_cases=50)
    assert len(l_vecs) >= 50
    assert any(v["delta_amount"] < 0 and v["num_buckets"] > 0 for v in l_vecs)

    # Mock Gemini Call #1 (buggy round) -> sandbox mismatch -> Call #2 repair (floor(x + 0.5)) -> verified
    payroll_c = (SAMPLES_DIR / "payroll_tax.c").read_text(encoding="utf-8")
    call_count = {"translate": 0, "repair": 0}

    def fake_translate(**kwargs):
        call_count["translate"] += 1
        return {
            "modern_code": "def compute_annual_tax(gross_salary, regime_code): return float(round(gross_salary))\n",
            "line_map": [{"py_lines": [1, 1], "c_lines": [14, 48]}],
        }

    def fake_repair(**kwargs):
        call_count["repair"] += 1
        return {
            "modern_code": "import math\ndef compute_annual_tax(gross_salary, regime_code): return float(math.floor(gross_salary + 0.5))\n",
            "line_map": [{"py_lines": [1, 2], "c_lines": [14, 48]}],
            "diagnosis": "Replaced banker's round() with math.floor(x + 0.5).",
        }

    sandbox_calls = iter([
        {
            "status": "MISMATCH",
            "pass_count": 48,
            "total_tests": 50,
            "gcov_pct": 94.7,
            "gcov_summary": "branch_pct=94.7",
            "counterexample": {
                "test_index": 4,
                "inputs": {"gross_salary": 100005.0, "regime_code": 1},
                "c_output": "2501.000000",
                "python_output": "2500.0",
            },
            "test_vectors": [],
            "execution_mode": "mocked",
        },
        {
            "status": "VERIFIED",
            "pass_count": 50,
            "total_tests": 50,
            "gcov_pct": 94.7,
            "gcov_summary": "branch_pct=94.7",
            "counterexample": None,
            "test_vectors": [],
            "execution_mode": "mocked",
        },
    ])

    with (
        patch("backend.main.translate_c_to_python", side_effect=fake_translate),
        patch("backend.main.repair_python_translation", side_effect=fake_repair),
        patch("backend.main.run_differential_batch", side_effect=lambda **kw: next(sandbox_calls)),
    ):
        resp = client.post(
            "/api/analyze",
            json={"module_name": "payroll_tax.c", "c_code": payroll_c, "use_regression_fixture": False},
        )
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "VERIFIED_AFTER_REPAIR"
    assert data["repair_attempts"] == 1
    assert data["pass_count"] == 50
    assert data["manifest"] is not None
    assert call_count == {"translate": 1, "repair": 1}


def test_4_legacy_io_audit_flagged_manual_stub_required():
    io_c = (SAMPLES_DIR / "legacy_io_audit.c").read_text(encoding="utf-8")
    with patch("backend.main.translate_c_to_python") as mock_llm:
        resp = client.post(
            "/api/analyze",
            json={"module_name": "legacy_io_audit.c", "c_code": io_c, "use_regression_fixture": False},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["status"] == "MANUAL_STUB_REQUIRED"
        assert data["manifest"] is None
        mock_llm.assert_not_called()
        calls = {se["call"] for se in data["functions"][0]["side_effects"]}
        assert {"fopen", "fclose", "socket"}.issubset(calls)


def test_5_custom_input_endpoint():
    payroll_c = (SAMPLES_DIR / "payroll_tax.c").read_text(encoding="utf-8")
    with patch("backend.main.run_custom_input") as mock_custom:
        mock_custom.return_value = {
            "status": "MATCH",
            "inputs": {"gross_salary": 100005.0, "regime_code": 1},
            "c_output": "2501.000000",
            "python_output": "2501.0",
            "matched": True,
            "latency_ms": 120,
        }
        resp = client.post(
            "/api/run-custom-input",
            json={
                "module_name": "payroll_tax.c",
                "function_name": "compute_annual_tax",
                "c_code": payroll_c,
                "python_code": "def compute_annual_tax(g, r): return 2501.0\n",
                "inputs": {"gross_salary": 100005.0, "regime_code": 1},
            },
        )
    assert resp.status_code == 200
    assert resp.json()["matched"] is True


def test_6_ed25519_proof_valid_and_tamper_rejected():
    manifest = build_and_sign_manifest(
        module_name="payroll_tax.c",
        verification_mode="Differential Verification (50 Contract-Guided Cases)",
        status="VERIFIED_AFTER_REPAIR",
        repair_attempts_used=1,
        end_to_end_latency_ms=1420,
        gcov_c_branch_coverage_pct=94.7,
        original_c_source="double f(double x) { return x; }",
        verified_python3="def f(x): return float(x)",
        test_vectors=[{"inputs": {"x": 1.0}, "matched": True}],
        gcov_summary="branch_pct=94.7",
    )

    ok_resp = client.post("/api/verify-proof", json={"manifest": manifest})
    assert ok_resp.status_code == 200
    assert ok_resp.json()["valid"] is True

    tampered = json.loads(json.dumps(manifest))
    tampered["gcov_c_branch_coverage_pct"] = 94.8
    bad_resp = client.post("/api/verify-proof", json={"manifest": tampered})
    assert bad_resp.status_code == 200
    assert bad_resp.json()["valid"] is False


def test_7_ingest_repo_demo_and_zip():
    r_demo = client.post("/api/ingest-repo", json={"mode": "demo"})
    assert r_demo.status_code == 200
    demo = r_demo.json()
    assert demo["repo_name"] == "verimodern-demo-repo"
    assert demo["summary"]["total_c_files"] == 3
    assert demo["summary"]["gated_stubs"] == 1
    assert demo["summary"]["total_headers"] == 1

    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as zf:
        zf.writestr("sample/helper.h", "int helper(int a);\n")
        zf.writestr("sample/helper.c", "int helper(int a) { return a + 1; }\n")
        zf.writestr("sample/caller.c", '#include "helper.h"\nint caller(int x) { return helper(x) * 2; }\n')
    buf.seek(0)

    r_zip = client.post(
        "/api/ingest-repo",
        files={"file": ("demo_repo.zip", buf.getvalue(), "application/zip")},
    )
    assert r_zip.status_code == 200
    zdata = r_zip.json()
    order = zdata["call_graph"]["execution_order"]
    assert order.index("helper") < order.index("caller")

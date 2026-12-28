"""Tests for GitHub Repository Modernization & Graph Planner (backend/tests/test_repo_modernizer.py)."""

from __future__ import annotations

import io
import json
import sys
import zipfile
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

ROOT_DIR = Path(__file__).resolve().parent.parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from backend.main import app
from backend.repo_importer import (
    RepoImportError,
    build_dependency_plan,
    build_modernized_repo_zip,
    extract_repo_zip_safely,
    parse_github_url,
)

client = TestClient(app)


def test_1_github_url_parsing_and_zip_slip_protection():
    owner, repo, ref = parse_github_url("https://github.com/strawhats/legacy-c/tree/v2.0")
    assert (owner, repo, ref) == ("strawhats", "legacy-c", "v2.0")

    owner2, repo2, ref2 = parse_github_url("strawhats/legacy-c@main")
    assert (owner2, repo2, ref2) == ("strawhats", "legacy-c", "main")

    with pytest.raises(RepoImportError):
        parse_github_url("not-a-valid-url!!!")

    # Zip-slip protection
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as zf:
        zf.writestr("repo-main/../../etc/passwd.c", "int bad() { return 1; }")
        zf.writestr("repo-main/src/good.c", "int good(int x) { return x + 1; }")
    extracted = extract_repo_zip_safely(buf.getvalue(), strip_top_dir=True)
    assert "src/good.c" in extracted["c_files"]
    assert all(".." not in p for p in extracted["c_files"])


def test_2_bottom_up_scc_ordering_with_manual_stub():
    c_files = {
        "src/caller.c": "int leaf(int x);\nint caller(int y) { return leaf(y) * 2; }\n",
        "src/leaf.c": "int leaf(int x) { return x + 1; }\n",
        "src/io_gate.c": '#include <stdio.h>\nint log_it(int x) { FILE *f = fopen("a.txt", "w"); return 0; }\n',
    }
    plan = build_dependency_plan(c_files)
    order = plan["bottom_up_order"]
    assert order.index("src/leaf.c") < order.index("src/caller.c")
    assert plan["analyses"]["src/io_gate.c"].status == "MANUAL_STUB_REQUIRED"


def test_3_demo_fallback_and_exported_zip_structure():
    resp = client.post("/api/github/modernize", json={"use_demo_fallback": True})
    assert resp.status_code == 200
    data = resp.json()
    assert data["source_mode"] == "demo_fallback"
    statuses = {f["path"]: f["status"] for f in data["files"]}
    assert statuses["src/legacy_io_audit.c"] == "MANUAL_STUB_REQUIRED"

    z_resp = client.post("/api/github/export-zip", json={"repo_result": data})
    assert z_resp.status_code == 200
    names = zipfile.ZipFile(io.BytesIO(z_resp.content)).namelist()
    assert "audit/proof_manifest.json" in names
    assert "audit/change_and_trust_report.md" in names
    assert "MIGRATION_README.md" in names
    assert any(n.startswith("modernized/") for n in names)
    assert any(n.startswith("shims/") for n in names)

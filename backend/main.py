"""
VeriModern FastAPI Orchestrator (Starter Scaffold).

Owner: Nidhi Teresa Paul
Connects parser/, Gemini translation + bounded 3-retry repair loop,
sandbox/runner_client.py, and Ed25519 manifest signing/verification.
"""

from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

load_dotenv()

ROOT_DIR = Path(__file__).resolve().parent.parent
MOCK_RESPONSE_PATH = ROOT_DIR / "contracts" / "mock_api_response.json"

app = FastAPI(
    title="VeriModern Verification API",
    version="0.1.0",
    description="Verified AI Modernization of Legacy C Code to Python 3",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class AnalyzeRequest(BaseModel):
    module_name: str = Field(default="payroll_tax.c")
    c_code: str | None = Field(default=None)
    use_regression_fixture: bool = Field(
        default=False,
        description="Transparently returns locked fixture response when enabled.",
    )


class CustomRunRequest(BaseModel):
    module_name: str
    function_name: str
    c_code: str
    python_code: str
    inputs: dict[str, float | int]


class VerifyManifestRequest(BaseModel):
    manifest: dict[str, Any]


def _load_mock_modules() -> dict[str, Any]:
    if not MOCK_RESPONSE_PATH.exists():
        raise HTTPException(status_code=500, detail="contracts/mock_api_response.json missing")
    return json.loads(MOCK_RESPONSE_PATH.read_text(encoding="utf-8")).get("modules", {})


@app.get("/health")
def health_check() -> dict[str, str]:
    return {
        "status": "ok",
        "model": os.getenv("GEMINI_MODEL", "gemini-2.5-flash"),
    }


@app.post("/api/analyze")
def analyze_module(payload: AnalyzeRequest) -> dict[str, Any]:
    """
    Analyze a legacy C module:
      1. parser/ -> AST split, side-effect gate, local secret scrub, contract + harness
      2. Gemini Call #1 -> plain C-to-Python structured JSON ({modern_code, line_map})
      3. sandbox/ -> hardened Docker differential verification (50+ inputs)
      4. Bounded 3-retry Gemini Call #2 repair loop on counterexamples
      5. Ed25519-signed SHA-256 manifest
    """
    if payload.use_regression_fixture:
        modules = _load_mock_modules()
        if payload.module_name not in modules:
            raise HTTPException(status_code=404, detail=f"Unknown fixture module: {payload.module_name}")
        return {
            "source": "regression_fixture",
            **modules[payload.module_name],
        }

    raise HTTPException(
        status_code=501,
        detail=(
            "Live pipeline not wired yet — see backend/README_TASK.md "
            "(or pass use_regression_fixture=true for contract fixture output)."
        ),
    )


@app.post("/api/custom-run")
def custom_run(payload: CustomRunRequest) -> dict[str, Any]:
    """Run a judge's custom input live through both compiled C and repaired Python in Docker."""
    raise HTTPException(
        status_code=501,
        detail="Live custom-run sandbox hook pending — see backend/README_TASK.md.",
    )


@app.post("/api/verify-manifest")
def verify_manifest(payload: VerifyManifestRequest) -> dict[str, Any]:
    """Verify Ed25519 signature against pinned keys/ed25519_pub.pem and reject 1-byte tampering."""
    raise HTTPException(
        status_code=501,
        detail="Ed25519 manifest verification pending — see backend/README_TASK.md.",
    )

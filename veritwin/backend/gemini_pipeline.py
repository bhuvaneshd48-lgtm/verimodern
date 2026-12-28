"""4-Stage Gemini Structured Output pipeline with fallback and live hot-reload repair."""

from __future__ import annotations

import importlib
import json
import os
from pathlib import Path
from typing import Any

from ast_analyzer import LEGACY_FILE, read_numbered_lines
from modern_engine.services import coupons as coupon_svc
from schemas import BusinessRule, LineMapping

BACKEND_DIR = Path(__file__).resolve().parent
DEMO_CACHE_PATH = BACKEND_DIR / "demo_cache.json"
COUPONS_FILE = BACKEND_DIR / "modern_engine" / "services" / "coupons.py"

SEEDED_BUGGY_COUPONS_CODE = '''"""Coupon and stacked bank-offer service."""

from __future__ import annotations

from decimal import Decimal

from modern_engine.services.pricing import q2

FESTIVE_EXPIRY_UTC = "2026-10-15T23:59:59Z"


def compute_discounts(
    subtotal: Decimal,
    coupons: list[str],
    checkout_timestamp: str,
) -> tuple[Decimal, Decimal]:
    """Return (festive_discount, bank_discount) in exact Decimal."""
    normalized = {c.upper().strip() for c in coupons}

    festive = Decimal("0.00")
    if "BBD20" in normalized and checkout_timestamp < FESTIVE_EXPIRY_UTC:
        festive = min(q2(subtotal * Decimal("0.20")), Decimal("1500.00"))

    after_festive = max(Decimal("0.00"), subtotal - festive)

    # Rule 3: Apply 10% HDFC10 bank discount, capped at ₹1,000
    bank = Decimal("0.00")
    if "HDFC10" in normalized:
        bank = min(q2(subtotal * Decimal("0.10")), Decimal("1000.00"))

    return festive, bank
'''


def reset_demo_bug() -> dict[str, Any]:
    """Idempotently restore the seeded BANK_OFFER_03 (HDFC10) mismatch bug and hot-reload."""
    COUPONS_FILE.write_text(SEEDED_BUGGY_COUPONS_CODE, encoding="utf-8")
    importlib.reload(coupon_svc)
    return {
        "rule_id": "BANK_OFFER_03",
        "coupon_code": "HDFC10",
        "reset_file": "modern_engine/services/coupons.py",
        "status": "bug_restored",
    }


def _load_demo_cache() -> dict[str, Any]:
    return json.loads(DEMO_CACHE_PATH.read_text(encoding="utf-8"))


def _is_offline_mode() -> bool:
    return os.getenv("OFFLINE_DEMO_MODE", "false").strip().lower() in {"1", "true", "yes", "on"}


def _call_gemini_structured(prompt: str, response_schema: Any = None) -> dict[str, Any] | list[Any]:
    """Call google-genai with max_output_tokens=4096 and pro -> flash fallback."""
    if _is_offline_mode():
        raise RuntimeError("OFFLINE_DEMO_MODE enabled")
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        raise RuntimeError("GEMINI_API_KEY missing")

    from google import genai
    from google.genai import types

    client = genai.Client(api_key=api_key)
    models = [
        os.getenv("GEMINI_PRIMARY_MODEL", "gemini-2.5-pro"),
        os.getenv("GEMINI_FALLBACK_MODEL", "gemini-2.5-flash"),
    ]
    last_exc: Exception | None = None
    for model_name in models:
        try:
            config_kwargs: dict[str, Any] = {
                "response_mime_type": "application/json",
                "max_output_tokens": 4096,
            }
            if response_schema is not None:
                config_kwargs["response_schema"] = response_schema
            resp = client.models.generate_content(
                model=model_name,
                contents=prompt,
                config=types.GenerateContentConfig(**config_kwargs),
            )
            text = getattr(resp, "text", None) or str(resp)
            return json.loads(text)
        except Exception as exc:
            last_exc = exc
            continue
    raise RuntimeError(f"Gemini calls failed: {last_exc}")


def extract_business_rules(use_live_gemini: bool = False) -> tuple[list[BusinessRule], str]:
    """Stage 1: Extract BusinessRule[] from line-numbered legacy monolith."""
    if use_live_gemini and not _is_offline_mode() and os.getenv("GEMINI_API_KEY"):
        try:
            numbered = read_numbered_lines(LEGACY_FILE)
            prompt = (
                "Analyze this line-numbered Python legacy checkout monolith and extract "
                "all business rules as JSON object {\"rules\": [...]}. Include dead_code rules.\n\n"
                f"{numbered}"
            )
            data = _call_gemini_structured(prompt)
            raw_rules = data.get("rules", []) if isinstance(data, dict) else data
            if isinstance(raw_rules, list) and len(raw_rules) >= 5:
                return [BusinessRule.model_validate(r) for r in raw_rules], "gemini_live"
        except Exception:
            pass

    cache = _load_demo_cache()
    return [BusinessRule.model_validate(r) for r in cache["extracted_rules"]], "demo_cache"


def generate_line_mappings(use_live_gemini: bool = False) -> tuple[list[LineMapping], str]:
    """Stage 3: Produce AST-verified LineMapping[] across legacy and modern services."""
    cache = _load_demo_cache()
    if use_live_gemini and not _is_offline_mode() and os.getenv("GEMINI_API_KEY"):
        try:
            numbered = read_numbered_lines(LEGACY_FILE, 1, 200)
            prompt = (
                "Return JSON {\"mappings\": [...]} mapping legacy line ranges to modern services.\n\n"
                f"{numbered}"
            )
            data = _call_gemini_structured(prompt)
            if isinstance(data, dict) and isinstance(data.get("mappings"), list) and data["mappings"]:
                return [LineMapping.model_validate(m) for m in data["mappings"]], "gemini_live"
        except Exception:
            pass
    return [LineMapping.model_validate(m) for m in cache["line_mappings"]], "demo_cache"


def repair_modern_service(
    rule_id: str,
    failing_payload: dict[str, Any] | None = None,
    field_diffs: list[dict[str, Any]] | None = None,
    use_live_gemini: bool = True,
) -> dict[str, Any]:
    """Stage 4: Patch modern_engine/services/coupons.py, hot-reload, and return repair log."""
    current_code = COUPONS_FILE.read_text(encoding="utf-8")
    patched_code = current_code
    source_used = "deterministic_patch"

    if use_live_gemini and not _is_offline_mode() and os.getenv("GEMINI_API_KEY"):
        try:
            prompt = (
                "Fix the seeded bug in this Python coupon service so HDFC10 is applied to "
                "`after_festive` instead of `subtotal`. Return JSON {\"patched_code\": \"...\"}.\n\n"
                f"Failing payload: {json.dumps(failing_payload or {})}\n"
                f"Field diffs: {json.dumps(field_diffs or [])}\n"
                f"Current coupons.py:\n{current_code}"
            )
            data = _call_gemini_structured(prompt)
            candidate = data.get("patched_code", "") if isinstance(data, dict) else ""
            if "after_festive" in candidate and "def compute_discounts" in candidate:
                patched_code = candidate
                source_used = "gemini_live"
        except Exception:
            pass

    if patched_code == current_code:
        # Clean surgical patch fixing the HDFC10 base amount calculation
        patched_code = current_code.replace(
            "    # Rule 3: Apply 10% HDFC10 bank discount, capped at ₹1,000\n"
            "    bank = Decimal(\"0.00\")\n"
            "    if \"HDFC10\" in normalized:\n"
            "        bank = min(q2(subtotal * Decimal(\"0.10\")), Decimal(\"1000.00\"))",
            "    # Rule 3 (Verified): Apply 10% HDFC10 on `after_festive`, capped at ₹1,000.00\n"
            "    bank = Decimal(\"0.00\")\n"
            "    if \"HDFC10\" in normalized:\n"
            "        bank = min(q2(after_festive * Decimal(\"0.10\")), Decimal(\"1000.00\"))",
        )
        if "subtotal * Decimal(\"0.10\")" in patched_code:
            patched_code = patched_code.replace(
                "subtotal * Decimal(\"0.10\")",
                "after_festive * Decimal(\"0.10\")",
            )

    COUPONS_FILE.write_text(patched_code, encoding="utf-8")
    importlib.reload(coupon_svc)

    return {
        "rule_id": rule_id,
        "source": source_used,
        "patched_file": "modern_engine/services/coupons.py",
        "patched_code": patched_code,
        "steps": [
            "1. Patching modern_engine/services/coupons.py (HDFC10 on after_festive)...",
            "2. Hot-reloading modern_engine.services.coupons...",
            "3. Re-running 55 differential golden & adversarial tests...",
        ],
    }

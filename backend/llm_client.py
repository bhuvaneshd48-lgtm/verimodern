"""Gemini client helpers for initial translation, repair, and optimization."""

from __future__ import annotations

import json
import os
import re
from typing import Any

_GEMINI_ENABLED: bool = os.getenv("GEMINI_ENABLED", "true").strip().lower() not in {
    "0",
    "false",
    "off",
    "no",
}


def is_gemini_enabled() -> bool:
    """Return whether live Gemini API calls are currently enabled."""
    return _GEMINI_ENABLED


def set_gemini_enabled(enabled: bool) -> bool:
    """Enable or disable live Gemini API calls at runtime."""
    global _GEMINI_ENABLED
    _GEMINI_ENABLED = bool(enabled)
    return _GEMINI_ENABLED


def _generate(prompt: str) -> str:
    if not _GEMINI_ENABLED:
        raise RuntimeError("Gemini API is toggled OFF (token-saver mode)")
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        raise RuntimeError("GEMINI_API_KEY is not configured")
    from google import genai

    client = genai.Client(api_key=api_key)
    response = client.models.generate_content(
        model=os.getenv("GEMINI_MODEL", "gemini-2.5-flash"),
        contents=prompt,
        config={"response_mime_type": "application/json"},
    )
    text = getattr(response, "text", None) or str(response)
    return re.sub(r"^```(?:json)?\s*|\s*```$", "", text.strip())


def generate_initial_python(scrubbed_c: str, func_spec: dict[str, Any]) -> str:
    prompt = (
        "Translate the C function to Python 3. Return plain structured JSON "
        '{"modern_code":"...", "line_map":[...]}. '
        "Do not include hints about C rounding, division, or modulo semantics.\n\n"
        f"C function:\n{scrubbed_c}"
    )
    return json.loads(_generate(prompt)).get("modern_code", "")


def repair_python(
    scrubbed_c: str,
    prev_py: str,
    failures: list,
    attempt_num: int,
) -> str:
    mode = "surgical patch using the exact counterexample" if attempt_num <= 2 else "fresh-slate rewrite"
    prompt = (
        "Return JSON {\"modern_code\":\"...\", \"line_map\": [...]}. "
        f"For repair attempt {attempt_num}, perform a {mode}. "
        "If needed, use C semantics: int(a / b), math.fmod, "
        "and math.floor(x + 0.5).\n\n"
        f"Scrubbed C:\n{scrubbed_c}\nPrevious Python:\n{prev_py}\n"
        f"Failure history:\n{json.dumps(failures, ensure_ascii=False)}"
    )
    return json.loads(_generate(prompt)).get("modern_code", prev_py)


def optimize_python(verified_py: str) -> str:
    prompt = (
        "Optimize this already-verified Python 3 implementation. "
        "Preserve observable behavior exactly. Return JSON "
        '{"optimized_code":"...","optimization_notes":[...]}. '
        f"Python:\n{verified_py}"
    )
    return json.loads(_generate(prompt)).get("optimized_code", verified_py)

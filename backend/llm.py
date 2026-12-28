"""
VeriModern Gemini Translation & Bounded 3-Retry Repair Client (backend/llm.py).

Prompt rule (from backend/README_TASK.md):
  - Call #1 (initial translation): Standard, plain C-to-Python structured JSON prompt
    with NO C-quirk hints so natural Pass@1 bugs surface honestly.
  - Call #2 (repair loop, max 3 retries): Inject targeted C-semantics diagnostics and
    failing counterexample details; Try 3 performs a fresh-slate rewrite.

Includes:
  - Bounded retry with exponential backoff on HTTP 429 / transient errors.
  - Token usage extraction and transparent cost estimation per call.
"""

from __future__ import annotations

import json
import os
import re
import time
from typing import Any

from google import genai
from google.genai import types

# Approximate Gemini 2.5 Flash pricing (USD per 1M tokens) — clearly labeled as estimate
DEFAULT_INPUT_COST_PER_1M = 0.30
DEFAULT_OUTPUT_COST_PER_1M = 2.50
MAX_TRANSIENT_RETRIES = 3
BASE_BACKOFF_SECONDS = 1.0


class GeminiAPIError(RuntimeError):
    """Structured error raised for rate limits (429), missing config, or transient failures."""

    def __init__(self, message: str, *, status_code: int = 502, error_type: str = "gemini_error") -> None:
        super().__init__(message)
        self.status_code = status_code
        self.error_type = error_type


def estimate_tokens(text: str) -> int:
    """Transparent ~4 chars/token fallback when usage metadata is unavailable."""
    if not text:
        return 0
    return max(1, round(len(text) / 4))


def estimate_cost_usd(prompt_tokens: int, completion_tokens: int) -> float:
    in_cost = (prompt_tokens / 1_000_000.0) * DEFAULT_INPUT_COST_PER_1M
    out_cost = (completion_tokens / 1_000_000.0) * DEFAULT_OUTPUT_COST_PER_1M
    return round(in_cost + out_cost, 6)


def _extract_usage(response: Any, prompt_text: str, response_text: str) -> dict[str, Any]:
    usage = getattr(response, "usage_metadata", None)
    if usage is not None:
        p_tok = int(getattr(usage, "prompt_token_count", 0) or 0)
        c_tok = int(getattr(usage, "candidates_token_count", 0) or 0)
        t_tok = int(getattr(usage, "total_token_count", 0) or (p_tok + c_tok))
        if p_tok > 0 or c_tok > 0:
            return {
                "prompt_tokens": p_tok,
                "completion_tokens": c_tok,
                "total_tokens": t_tok,
                "estimated": False,
                "estimated_cost_usd": estimate_cost_usd(p_tok, c_tok),
            }

    p_tok = estimate_tokens(prompt_text)
    c_tok = estimate_tokens(response_text)
    return {
        "prompt_tokens": p_tok,
        "completion_tokens": c_tok,
        "total_tokens": p_tok + c_tok,
        "estimated": True,
        "estimated_cost_usd": estimate_cost_usd(p_tok, c_tok),
    }


def _is_rate_limit_or_transient(exc: Exception) -> tuple[bool, bool]:
    """Return (is_retryable, is_rate_limit)."""
    msg = str(exc).lower()
    code = getattr(exc, "code", None) or getattr(exc, "status_code", None)
    if code == 429 or "429" in msg or "resource_exhausted" in msg or "rate limit" in msg or "quota" in msg:
        return True, True
    if code in {500, 502, 503, 504} or any(
        tok in msg for tok in ("503", "500", "504", "unavailable", "timeout", "temporarily", "overloaded")
    ):
        return True, False
    return False, False


def _call_gemini_with_backoff(
    client: Any,
    model: str,
    prompt: str,
    temperature: float,
    simulate_429: bool = False,
) -> Any:
    last_exc: Exception | None = None
    backoff_base = 0.05 if simulate_429 else BASE_BACKOFF_SECONDS
    for attempt in range(MAX_TRANSIENT_RETRIES + 1):
        try:
            if simulate_429:
                raise RuntimeError("429 RESOURCE_EXHAUSTED: Simulated Gemini HTTP 429 rate limit")
            return client.models.generate_content(
                model=model,
                contents=prompt,
                config=types.GenerateContentConfig(
                    response_mime_type="application/json",
                    temperature=temperature,
                ),
            )
        except Exception as exc:
            last_exc = exc
            retryable, is_rate_limit = _is_rate_limit_or_transient(exc)
            if not retryable or attempt >= MAX_TRANSIENT_RETRIES:
                if is_rate_limit:
                    raise GeminiAPIError(
                        f"Gemini API rate limit (HTTP 429) reached after {MAX_TRANSIENT_RETRIES} bounded exponential backoff retries. "
                        "Wait a moment and retry, or switch to Demo Replay.",
                        status_code=429,
                        error_type="rate_limit_429",
                    ) from exc
                raise GeminiAPIError(
                    f"Gemini API call failed: {exc}",
                    status_code=503 if retryable else 502,
                    error_type="transient_failure" if retryable else "gemini_error",
                ) from exc
            time.sleep(backoff_base * (2 ** attempt))

    raise GeminiAPIError(f"Gemini API call failed: {last_exc}", status_code=503, error_type="transient_failure")


def _get_client_and_model() -> tuple[genai.Client, str]:
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key or api_key == "your_gemini_api_key_here":
        raise GeminiAPIError(
            "GEMINI_API_KEY is not configured. Set it in .env or pass use_regression_fixture=true.",
            status_code=503,
            error_type="missing_api_key",
        )
    model = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite").strip() or "gemini-3.5-flash-lite"
    return genai.Client(api_key=api_key), model


def _extract_json_object(text: str) -> dict[str, Any]:
    raw = (text or "").strip()
    fence = re.search(r"```(?:json)?\s*(\{.*\})\s*```", raw, re.DOTALL)
    if fence:
        raw = fence.group(1)
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        start = raw.find("{")
        end = raw.rfind("}")
        if start != -1 and end > start:
            return json.loads(raw[start : end + 1])
        raise ValueError(f"Gemini did not return valid JSON:\n{text[:500]}")


def _normalize_line_map(raw_map: Any) -> list[dict[str, list[int]]]:
    if not isinstance(raw_map, list):
        return []
    cleaned: list[dict[str, list[int]]] = []
    for entry in raw_map:
        if not isinstance(entry, dict):
            continue
        py_lines = entry.get("py_lines")
        c_lines = entry.get("c_lines")
        if (
            isinstance(py_lines, list)
            and len(py_lines) == 2
            and isinstance(c_lines, list)
            and len(c_lines) == 2
        ):
            cleaned.append(
                {
                    "py_lines": [int(py_lines[0]), int(py_lines[1])],
                    "c_lines": [int(c_lines[0]), int(c_lines[1])],
                }
            )
    return cleaned


def translate_c_to_python(
    scrubbed_c_code: str,
    function_name: str,
    c_line_range: list[int],
) -> dict[str, Any]:
    """
    Gemini Call #1: Plain structured JSON translation ({modern_code, line_map}).
    Intentionally avoids front-loading C-quirk hints.
    """
    client, model = _get_client_and_model()
    prompt = f"""Translate the following C function `{function_name}` (original line range {c_line_range[0]}-{c_line_range[1]}) into clean Python 3.

Return ONLY a JSON object with this exact shape:
{{
  "modern_code": "<complete Python 3 source code defining `{function_name}`>",
  "line_map": [
    {{ "py_lines": [start_line, end_line], "c_lines": [orig_c_start_line, orig_c_end_line] }}
  ]
}}

Rules:
- Preserve the exact function name `{function_name}` and parameter order.
- Include any required imports (e.g., `import math`) at the top of `modern_code`.
- `py_lines` are 1-based line numbers within `modern_code`.
- `c_lines` are 1-based line numbers within the original C file (starting at line {c_line_range[0]}).
- Do not include markdown fences or commentary outside the JSON.

C function:
```c
{scrubbed_c_code}
```"""

    response = _call_gemini_with_backoff(client, model, prompt, temperature=0.1)
    response_text = response.text or ""
    parsed = _extract_json_object(response_text)
    modern_code = str(parsed.get("modern_code", "")).strip()
    if not modern_code:
        raise GeminiAPIError("Gemini translation returned empty modern_code", status_code=502)
    return {
        "modern_code": modern_code + "\n",
        "line_map": _normalize_line_map(parsed.get("line_map")),
        "usage": _extract_usage(response, prompt, response_text),
    }


def repair_python_translation(
    *,
    scrubbed_c_code: str,
    current_python_code: str,
    function_name: str,
    c_line_range: list[int],
    attempt: int,
    counterexample_history: list[dict[str, Any]],
) -> dict[str, Any]:
    """
    Gemini Call #2: Bounded 3-retry auto-repair.
      - Attempts 1-2: Surgical patch from exact counterexample mismatch.
      - Attempt 3: Fresh-slate rewrite from scrubbed C + failure history.
    """
    client, model = _get_client_and_model()
    latest = counterexample_history[-1]
    history_json = json.dumps(counterexample_history, indent=2)

    strategy_instruction = (
        "Perform a SURGICAL PATCH on the current Python 3 code to fix the exact failing counterexample."
        if attempt < 3
        else "Perform a FRESH-SLATE REWRITE of the Python 3 function from the original C source, ensuring every previous counterexample passes."
    )

    prompt = f"""You are repairing a Python 3 translation of C function `{function_name}` (original C lines {c_line_range[0]}-{c_line_range[1]}).
Repair attempt: {attempt} of 3.
Strategy: {strategy_instruction}

Failing counterexample (latest):
{json.dumps(latest, indent=2)}

Full counterexample history:
{history_json}

C-vs-Python semantics checklist:
- C integer division `/` truncates toward zero: use `int(a / b)` (NOT Python `//` floor division for negative numbers).
- C signed remainder `%` keeps dividend's sign: use `int(math.fmod(a, b))` (NOT Python `%` positive modulo for negative numbers).
- C `floor(x + 0.5)` rounds half away from zero: use `math.floor(x + 0.5)` (NOT Python `round()`, which uses banker's rounding).
- Preserve exact floating-point comparisons, branch boundaries, and return types.

Return ONLY a JSON object with this exact shape:
{{
  "modern_code": "<repaired Python 3 source code defining `{function_name}`>",
  "line_map": [
    {{ "py_lines": [start_line, end_line], "c_lines": [orig_c_start_line, orig_c_end_line] }}
  ],
  "diagnosis": "<concise 1-sentence root cause of the mismatch and how it was fixed>"
}}

Original scrubbed C function:
```c
{scrubbed_c_code}
```

Previous Python 3 code:
```python
{current_python_code}
```"""

    response = _call_gemini_with_backoff(client, model, prompt, temperature=0.05)
    response_text = response.text or ""
    parsed = _extract_json_object(response_text)
    modern_code = str(parsed.get("modern_code", "")).strip()
    if not modern_code:
        raise GeminiAPIError("Gemini repair returned empty modern_code", status_code=502)
    return {
        "modern_code": modern_code + "\n",
        "line_map": _normalize_line_map(parsed.get("line_map")),
        "diagnosis": str(parsed.get("diagnosis", "Semantic mismatch repaired using C-oracle counterexample.")),
        "usage": _extract_usage(response, prompt, response_text),
    }

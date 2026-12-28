"""Pre-AI local secret scrubber for C source code."""

from __future__ import annotations

import re

_DEFINE_SECRET_RE = re.compile(
    r'^(?P<prefix>\s*#define\s+[A-Z0-9_]*(?:API_KEY|SECRET|TOKEN|PASSWORD|DUMMY_API_KEY)[A-Z0-9_]*\s+)"(?P<value>[^"]*)"',
    re.MULTILINE,
)

_PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    ("aws_key", re.compile(r"\b(?:AKIA|ASIA)[0-9A-Z]{16}\b")),
    ("bearer_token", re.compile(r"\bBearer\s+[A-Za-z0-9._\-+/=]{8,}")),
    ("email", re.compile(r"\b[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}\b")),
    (
        "secret_literal",
        re.compile(
            r'(?i)(?:api_key|secret|token|password|dummy_api_key)\s*[=:]\s*"([^"]+)"'
        ),
    ),
]


def _line_number(text: str, offset: int) -> int:
    return text.count("\n", 0, offset) + 1


def scrub_secrets(raw_c: str) -> tuple[str, list[dict]]:
    """Detect and redact hardcoded secrets from C source code.

    Returns ``(scrubbed_c, redactions)`` where each redaction dict has
    ``{"placeholder", "type", "line"}``.
    """
    redactions: list[dict] = []
    counter = 0

    def _next_placeholder(secret_type: str, line: int) -> str:
        nonlocal counter
        counter += 1
        placeholder = f"REDACTED_SECRET_{counter}"
        redactions.append({"placeholder": placeholder, "type": secret_type, "line": line})
        return placeholder

    # 1. #define directives with sensitive macro names
    def _replace_define(match: re.Match[str]) -> str:
        line = _line_number(raw_c, match.start())
        placeholder = _next_placeholder("define_secret", line)
        return f'{match.group("prefix")}"{placeholder}"'

    scrubbed = _DEFINE_SECRET_RE.sub(_replace_define, raw_c)

    # 2. Inline patterns (AWS keys, bearer tokens, emails, secret string assignments)
    for secret_type, pattern in _PATTERNS:
        if secret_type == "secret_literal":
            def _replace_kv(match: re.Match[str], stype: str = secret_type) -> str:
                val = match.group(1)
                if val.startswith("REDACTED_SECRET_"):
                    return match.group(0)
                line = _line_number(scrubbed, match.start())
                placeholder = _next_placeholder(stype, line)
                start, end = match.span(1)
                rel_start = start - match.start()
                rel_end = end - match.start()
                whole = match.group(0)
                return whole[:rel_start] + placeholder + whole[rel_end:]

            scrubbed = pattern.sub(_replace_kv, scrubbed)
        else:
            def _replace_match(match: re.Match[str], stype: str = secret_type) -> str:
                line = _line_number(scrubbed, match.start())
                return _next_placeholder(stype, line)

            scrubbed = pattern.sub(_replace_match, scrubbed)

    return scrubbed, redactions

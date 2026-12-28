"""Lightweight standard-library C function extractor."""

from __future__ import annotations

import re

_COMMENT_OR_STRING_RE = re.compile(
    r"//[^\n]*|/\*[\s\S]*?\*/|\"(?:\\.|[^\"\\])*\"|'(?:\\.|[^'\\])*'"
)

_FUNC_SIG_RE = re.compile(
    r"\b(?P<ret>(?:unsigned\s+)?(?:int|long|double|float))\s+"
    r"(?P<name>[A-Za-z_][A-Za-z0-9_]*)\s*"
    r"\((?P<params>[^)]*)\)\s*\{"
)

_PARAM_RE = re.compile(
    r"^\s*(?:const\s+)?(?P<type>(?:unsigned\s+)?(?:int|long|double|float)(?:\s*\*+)?)\s*"
    r"(?P<name>[A-Za-z_][A-Za-z0-9_]*)\s*$"
)


def strip_comments(raw_c: str) -> str:
    """Strip C line and block comments while preserving line numbers and strings."""

    def _repl(match: re.Match[str]) -> str:
        token = match.group(0)
        if token.startswith("//") or token.startswith("/*"):
            return re.sub(r"[^\n]", " ", token)
        return token

    return _COMMENT_OR_STRING_RE.sub(_repl, raw_c)


def _find_matching_brace(code: str, open_idx: int) -> int:
    depth = 0
    for idx in range(open_idx, len(code)):
        ch = code[idx]
        if ch == "{":
            depth += 1
        elif ch == "}":
            depth -= 1
            if depth == 0:
                return idx
    return -1


def _parse_params(raw_params: str) -> list[dict]:
    stripped = raw_params.strip()
    if not stripped or stripped == "void":
        return []
    params: list[dict] = []
    for part in stripped.split(","):
        m = _PARAM_RE.match(part)
        if m:
            params.append(
                {
                    "type": " ".join(m.group("type").split()),
                    "name": m.group("name"),
                }
            )
    return params


def extract_functions(raw_c: str) -> list[dict]:
    """Parse top-level C functions with scalar return types.

    Skips ``main()``. Each returned dict contains:
    ``name``, ``return_type``, ``params``, ``start_line``, ``end_line``, ``body``.
    """
    cleaned = strip_comments(raw_c)
    functions: list[dict] = []

    pos = 0
    while pos < len(cleaned):
        match = _FUNC_SIG_RE.search(cleaned, pos)
        if not match:
            break

        # Ensure the match is at top level (brace depth 0 before signature)
        brace_depth = cleaned.count("{", 0, match.start()) - cleaned.count(
            "}", 0, match.start()
        )
        if brace_depth != 0:
            pos = match.end()
            continue

        open_brace = match.end() - 1
        close_brace = _find_matching_brace(cleaned, open_brace)
        if close_brace == -1:
            break

        name = match.group("name")
        if name != "main":
            start_line = raw_c.count("\n", 0, match.start()) + 1
            end_line = raw_c.count("\n", 0, close_brace) + 1
            functions.append(
                {
                    "name": name,
                    "return_type": " ".join(match.group("ret").split()),
                    "params": _parse_params(match.group("params")),
                    "start_line": start_line,
                    "end_line": end_line,
                    "body": raw_c[open_brace + 1 : close_brace],
                }
            )

        pos = close_brace + 1

    return functions

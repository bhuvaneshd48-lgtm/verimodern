"""Static side-effect security gate for extracted C functions."""

from __future__ import annotations

import re

FORBIDDEN_CALLS: tuple[str, ...] = (
    "fopen",
    "fclose",
    "fwrite",
    "fprintf",
    "socket",
    "connect",
    "system",
    "popen",
    "exec",
    "remove",
    "unlink",
)

_CALL_RE = re.compile(r"\b(" + "|".join(FORBIDDEN_CALLS) + r")\s*\(")


def scan_side_effects(functions: list[dict]) -> tuple[list[dict], list[dict]]:
    """Scan function bodies for forbidden I/O, network, or process calls.

    Sets ``is_pure`` on each function dict (``True`` if clean, ``False`` otherwise)
    and returns ``(annotated_functions, flagged_stubs)``.
    """
    annotated: list[dict] = []
    flagged_stubs: list[dict] = []

    for func in functions:
        entry = dict(func)
        body = entry.get("body", "")
        base_line = int(entry.get("start_line", 1))
        found = False

        for match in _CALL_RE.finditer(body):
            found = True
            rel_line = body.count("\n", 0, match.start())
            flagged_stubs.append(
                {
                    "function": entry["name"],
                    "call": match.group(1),
                    "line": base_line + rel_line,
                    "status": "MANUAL STUB REQUIRED",
                }
            )

        entry["is_pure"] = not found
        annotated.append(entry)

    return annotated, flagged_stubs

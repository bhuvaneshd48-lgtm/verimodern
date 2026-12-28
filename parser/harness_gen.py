"""C CLI test harness generator for differential verification."""

from __future__ import annotations

import re

_MAIN_RE = re.compile(
    r"\b(?:int|void)\s+main\s*\([^)]*\)\s*\{"
)


def _strip_existing_main(raw_c: str) -> str:
    """Remove any existing ``main()`` function definition from C source."""
    match = _MAIN_RE.search(raw_c)
    if not match:
        return raw_c.strip()

    open_brace = match.end() - 1
    depth = 0
    close_brace = -1
    for idx in range(open_brace, len(raw_c)):
        if raw_c[idx] == "{":
            depth += 1
        elif raw_c[idx] == "}":
            depth -= 1
            if depth == 0:
                close_brace = idx
                break

    if close_brace == -1:
        return raw_c.strip()

    return (raw_c[: match.start()] + raw_c[close_brace + 1 :]).strip()


def _converter_for_type(c_type: str) -> str:
    if "double" in c_type or "float" in c_type:
        return "atof"
    return "atoi"


def _printf_fmt_for_type(c_type: str) -> str:
    if "double" in c_type or "float" in c_type:
        return "%.10g"
    return "%d"


def generate_harness(raw_c: str, func_spec: dict) -> str:
    """Generate a standalone ``harness.c`` that invokes ``func_spec`` from CLI args."""
    source_body = _strip_existing_main(raw_c)
    func_name = func_spec["name"]
    ret_type = func_spec["return_type"]
    params = func_spec.get("params", [])

    headers = []
    for inc in ("<stdio.h>", "<stdlib.h>"):
        if inc not in source_body:
            headers.append(f"#include {inc}")

    arg_decls: list[str] = []
    arg_names: list[str] = []
    for idx, param in enumerate(params, start=1):
        p_type = param["type"]
        p_name = param["name"]
        conv = _converter_for_type(p_type)
        arg_decls.append(f"    {p_type} {p_name} = ({p_type}){conv}(argv[{idx}]);")
        arg_names.append(p_name)

    expected_argc = len(params) + 1
    fmt = _printf_fmt_for_type(ret_type)
    call_args = ", ".join(arg_names)

    lines = [
        *headers,
        "",
        source_body,
        "",
        "int main(int argc, char *argv[]) {",
        f"    if (argc < {expected_argc}) {{",
        f'        fprintf(stderr, "Usage: %s <{len(params)} args>\\n", argv[0]);',
        "        return 1;",
        "    }",
        *arg_decls,
        f"    {ret_type} result = {func_name}({call_args});",
        f'    printf("{fmt}\\n", result);',
        "    return 0;",
        "}",
        "",
    ]
    return "\n".join(lines)

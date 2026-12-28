"""
VeriModern AST Parser, Side-Effect Security Gate, Local Secret Scrubber,
Input Contract Extractor & Scalar C Harness Generator.

Owner: Aditya Kumar Gupta
Uses tree-sitter + tree-sitter-c to parse legacy C modules safely before AI translation.
"""

from __future__ import annotations

import re
from dataclasses import asdict, dataclass, field
from typing import Any

from tree_sitter import Language, Node, Parser
import tree_sitter_c

C_LANGUAGE = Language(tree_sitter_c.language())

# Unsupported external / side-effecting calls quarantined upfront by the AST security gate.
SIDE_EFFECT_CALLS: dict[str, str] = {
    # File I/O
    "fopen": "FILE_IO",
    "freopen": "FILE_IO",
    "fclose": "FILE_IO",
    "fread": "FILE_IO",
    "fwrite": "FILE_IO",
    "fprintf": "FILE_IO",
    "fscanf": "FILE_IO",
    "fputs": "FILE_IO",
    "fgets": "FILE_IO",
    "remove": "FILE_IO",
    "rename": "FILE_IO",
    "open": "FILE_IO",
    "close": "FILE_IO",
    "read": "FILE_IO",
    "write": "FILE_IO",
    "unlink": "FILE_IO",
    "stat": "FILE_IO",
    # Network I/O
    "socket": "NETWORK_IO",
    "connect": "NETWORK_IO",
    "bind": "NETWORK_IO",
    "listen": "NETWORK_IO",
    "accept": "NETWORK_IO",
    "send": "NETWORK_IO",
    "recv": "NETWORK_IO",
    "sendto": "NETWORK_IO",
    "recvfrom": "NETWORK_IO",
    "getaddrinfo": "NETWORK_IO",
    "curl_easy_perform": "NETWORK_IO",
    # OS / process execution
    "system": "OS_EXEC",
    "popen": "OS_EXEC",
    "exec": "OS_EXEC",
    "execl": "OS_EXEC",
    "execlp": "OS_EXEC",
    "execle": "OS_EXEC",
    "execv": "OS_EXEC",
    "execvp": "OS_EXEC",
    "execve": "OS_EXEC",
    "fork": "OS_EXEC",
    "vfork": "OS_EXEC",
    "dlopen": "OS_EXEC",
    # Database calls
    "sqlite3_open": "DB_IO",
    "sqlite3_exec": "DB_IO",
    "PQexec": "DB_IO",
    "mysql_query": "DB_IO",
}

SECRET_NAME_PATTERN = re.compile(
    r"(KEY|SECRET|TOKEN|PASSWORD|PASSWD|CREDENTIAL|API_KEY|AUTH)",
    re.IGNORECASE,
)
SECRET_VALUE_PATTERN = re.compile(
    r"(TEST_FAKE_|sk-[A-Za-z0-9]{8,}|AIza[A-Za-z0-9_-]{10,}|ghp_[A-Za-z0-9]{10,}|AKIA[A-Z0-9]{12,})",
)
DEFINE_STRING_PATTERN = re.compile(
    r'^(\s*#\s*define\s+([A-Za-z_][A-Za-z0-9_]*)\s+)"((?:\\.|[^"\\])*)"(.*)$'
)
VAR_STRING_PATTERN = re.compile(
    r'^(\s*(?:static\s+)?(?:const\s+)?char\s+(?:\*\s*)?([A-Za-z_][A-Za-z0-9_]*)\s*(?:\[\s*\])?\s*=\s*)"((?:\\.|[^"\\])*)"(.*)$'
)
EXEC_SQL_PATTERN = re.compile(r"\bEXEC\s+SQL\b", re.IGNORECASE)

SCALAR_TYPES = {"int", "long", "double", "float"}
COMPARISON_OPERATORS = {"<", "<=", ">", ">=", "==", "!="}


@dataclass
class ParameterSpec:
    name: str
    c_type: str
    min: float | int
    max: float | int

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


@dataclass
class SideEffect:
    call: str
    line: int
    category: str

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


@dataclass
class ScrubbedSecret:
    identifier: str
    placeholder: str
    line: int
    reason: str

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)

    def to_summary(self) -> str:
        return f"{self.identifier} -> {self.placeholder}"


@dataclass
class FunctionAnalysis:
    name: str
    return_type: str
    c_line_range: list[int]
    c_code: str
    scrubbed_c_code: str
    parameters: list[ParameterSpec]
    side_effects: list[SideEffect]
    boundary_hints: list[float | int]
    status: str  # "PURE" | "MANUAL_STUB_REQUIRED"
    contract: dict[str, Any]
    harness_code: str | None = None
    is_scalar_supported: bool = True

    def to_dict(self) -> dict[str, Any]:
        return {
            "name": self.name,
            "return_type": self.return_type,
            "c_line_range": self.c_line_range,
            "c_code": self.c_code,
            "scrubbed_c_code": self.scrubbed_c_code,
            "parameters": [p.to_dict() for p in self.parameters],
            "side_effects": [s.to_dict() for s in self.side_effects],
            "boundary_hints": self.boundary_hints,
            "status": self.status,
            "contract": self.contract,
            "harness_code": self.harness_code,
            "is_scalar_supported": self.is_scalar_supported,
        }


@dataclass
class ModuleAnalysis:
    module_name: str
    original_c_code: str
    scrubbed_c_code: str
    scrubbed_secrets: list[ScrubbedSecret]
    functions: list[FunctionAnalysis]
    has_side_effects: bool
    status: str  # "READY" | "MANUAL_STUB_REQUIRED" | "NO_FUNCTIONS"

    def to_dict(self) -> dict[str, Any]:
        return {
            "module_name": self.module_name,
            "original_c_code": self.original_c_code,
            "scrubbed_c_code": self.scrubbed_c_code,
            "scrubbed_secrets": [s.to_dict() for s in self.scrubbed_secrets],
            "functions": [f.to_dict() for f in self.functions],
            "has_side_effects": self.has_side_effects,
            "status": self.status,
        }


def _node_text(node: Node, source_bytes: bytes) -> str:
    return source_bytes[node.start_byte : node.end_byte].decode("utf-8", errors="replace")


def _normalize_c_type(raw_type: str) -> str:
    cleaned = " ".join(raw_type.replace("const", "").replace("unsigned", "").replace("signed", "").split())
    if cleaned in {"long int", "long long", "long long int"}:
        return "long"
    if cleaned in {"short", "short int"}:
        return "int"
    return cleaned or "int"


def scrub_secrets(c_code: str) -> tuple[str, list[ScrubbedSecret]]:
    """
    Locally redact sensitive string constants/tokens before sending C code to Gemini.
    Preserves line numbers and NEVER mutates the caller's original C source string.
    """
    c_code = c_code.lstrip("\ufeff").replace("\r\n", "\n").replace("\r", "\n")
    scrubbed_lines: list[str] = []
    findings: list[ScrubbedSecret] = []
    counter = 1

    for line_no, line in enumerate(c_code.splitlines(), start=1):
        define_match = DEFINE_STRING_PATTERN.match(line)
        if define_match:
            prefix, ident, value, suffix = define_match.groups()
            is_name_secret = bool(SECRET_NAME_PATTERN.search(ident))
            is_val_secret = bool(SECRET_VALUE_PATTERN.search(value))
            if (is_name_secret or is_val_secret) and not value.startswith("__REDACTED_SECRET_"):
                placeholder = f"__REDACTED_SECRET_{counter}__"
                counter += 1
                reason = (
                    "Matched API key / secret constant pattern"
                    if is_name_secret
                    else "Matched credential token value pattern"
                )
                findings.append(
                    ScrubbedSecret(
                        identifier=ident,
                        placeholder=placeholder,
                        line=line_no,
                        reason=reason,
                    )
                )
                scrubbed_lines.append(f'{prefix}"{placeholder}"{suffix}')
                continue

        var_match = VAR_STRING_PATTERN.match(line)
        if var_match:
            prefix, ident, value, suffix = var_match.groups()
            is_name_secret = bool(SECRET_NAME_PATTERN.search(ident))
            is_val_secret = bool(SECRET_VALUE_PATTERN.search(value))
            if (is_name_secret or is_val_secret) and not value.startswith("__REDACTED_SECRET_"):
                placeholder = f"__REDACTED_SECRET_{counter}__"
                counter += 1
                reason = (
                    "Matched sensitive variable identifier pattern"
                    if is_name_secret
                    else "Matched credential token value pattern"
                )
                findings.append(
                    ScrubbedSecret(
                        identifier=ident,
                        placeholder=placeholder,
                        line=line_no,
                        reason=reason,
                    )
                )
                scrubbed_lines.append(f'{prefix}"{placeholder}"{suffix}')
                continue

        scrubbed_lines.append(line)

    trailing_newline = "\n" if c_code.endswith("\n") else ""
    return "\n".join(scrubbed_lines) + trailing_newline, findings


def _walk(node: Node):
    yield node
    for child in node.children:
        yield from _walk(child)


def _extract_function_name(func_node: Node, source_bytes: bytes) -> str:
    declarator = func_node.child_by_field_name("declarator")
    current = declarator
    while current is not None:
        if current.type == "function_declarator":
            inner = current.child_by_field_name("declarator")
            if inner is not None:
                return _node_text(inner, source_bytes).strip()
        if current.type == "identifier":
            return _node_text(current, source_bytes).strip()
        next_decl = current.child_by_field_name("declarator")
        if next_decl is None:
            break
        current = next_decl
    return "unknown_function"


def _extract_return_type(func_node: Node, source_bytes: bytes) -> str:
    type_node = func_node.child_by_field_name("type")
    base_type = _node_text(type_node, source_bytes).strip() if type_node else "int"
    declarator = func_node.child_by_field_name("declarator")
    if declarator is not None and declarator.type == "pointer_declarator":
        return f"{base_type}*"
    return _normalize_c_type(base_type)


def _extract_parameters(func_node: Node, source_bytes: bytes) -> tuple[list[tuple[str, str]], bool]:
    """Return list of (param_name, c_type) and whether all params are scalar-supported."""
    declarator = func_node.child_by_field_name("declarator")
    while declarator is not None and declarator.type != "function_declarator":
        declarator = declarator.child_by_field_name("declarator")
    if declarator is None:
        return [], False

    params_node = declarator.child_by_field_name("parameters")
    if params_node is None:
        return [], True

    params: list[tuple[str, str]] = []
    scalar_ok = True

    for child in params_node.children:
        if child.type != "parameter_declaration":
            continue
        type_node = child.child_by_field_name("type")
        raw_type = _node_text(type_node, source_bytes).strip() if type_node else "int"
        if raw_type == "void" and child.child_by_field_name("declarator") is None:
            continue
        decl_node = child.child_by_field_name("declarator")
        param_name = _node_text(decl_node, source_bytes).strip() if decl_node else f"arg{len(params)}"
        if decl_node is not None and decl_node.type in {"pointer_declarator", "array_declarator"}:
            scalar_ok = False
        c_type = _normalize_c_type(raw_type)
        if c_type not in SCALAR_TYPES:
            scalar_ok = False
        params.append((param_name.lstrip("*"), c_type))

    return params, scalar_ok


def _detect_side_effects(func_node: Node, source_bytes: bytes) -> list[SideEffect]:
    effects: list[SideEffect] = []
    seen: set[tuple[str, int]] = set()

    for node in _walk(func_node):
        if node.type == "call_expression":
            fn_node = node.child_by_field_name("function")
            if fn_node is None:
                continue
            call_name = _node_text(fn_node, source_bytes).strip()
            line_no = node.start_point[0] + 1
            if call_name in SIDE_EFFECT_CALLS:
                key = (call_name, line_no)
                if key not in seen:
                    seen.add(key)
                    effects.append(
                        SideEffect(
                            call=call_name,
                            line=line_no,
                            category=SIDE_EFFECT_CALLS[call_name],
                        )
                    )

    # Also detect embedded EXEC SQL blocks inside the function body
    func_text = _node_text(func_node, source_bytes)
    func_start_line = func_node.start_point[0] + 1
    for offset, line in enumerate(func_text.splitlines()):
        if EXEC_SQL_PATTERN.search(line):
            line_no = func_start_line + offset
            key = ("EXEC SQL", line_no)
            if key not in seen:
                seen.add(key)
                effects.append(SideEffect(call="EXEC SQL", line=line_no, category="DB_IO"))

    effects.sort(key=lambda e: e.line)
    return effects


def _parse_numeric_literal(raw: str) -> float | int | None:
    cleaned = raw.strip().rstrip("fFlLuU")
    if not cleaned:
        return None
    try:
        if any(ch in cleaned for ch in (".", "e", "E")):
            return float(cleaned)
        return int(cleaned, 0)
    except ValueError:
        return None


def _extract_boundary_hints(func_node: Node, source_bytes: bytes, has_float_params: bool) -> list[float | int]:
    raw_values: set[float | int] = set()

    for node in _walk(func_node):
        if node.type == "binary_expression":
            op_node = node.child_by_field_name("operator")
            if op_node is None or _node_text(op_node, source_bytes) not in COMPARISON_OPERATORS:
                continue
            for side in ("left", "right"):
                operand = node.child_by_field_name(side)
                if operand is None:
                    continue
                if operand.type == "number_literal":
                    val = _parse_numeric_literal(_node_text(operand, source_bytes))
                    if val is not None:
                        raw_values.add(val)
                elif operand.type == "unary_expression":
                    text = _node_text(operand, source_bytes).replace(" ", "")
                    if text.startswith("-"):
                        val = _parse_numeric_literal(text[1:])
                        if val is not None:
                            raw_values.add(-val)
        elif node.type == "case_statement":
            val_node = node.child_by_field_name("value")
            if val_node is not None:
                val = _parse_numeric_literal(_node_text(val_node, source_bytes))
                if val is not None:
                    raw_values.add(val)

    hints: list[float | int] = []
    seen_float: set[float] = set()

    def _add(v: float | int) -> None:
        normalized: float | int = float(v) if has_float_params else (int(v) if float(v).is_integer() else float(v))
        fv = float(normalized)
        if fv not in seen_float:
            seen_float.add(fv)
            hints.append(normalized)

    _add(0.0 if has_float_params else 0)
    for val in sorted(raw_values, key=float):
        _add(val)
        # Add tight boundary epsilon for floating-point thresholds like 100000.0 -> 100000.01
        if has_float_params and abs(float(val)) >= 1000.0 and float(val).is_integer():
            _add(round(float(val) + 0.01, 2))
        elif not has_float_params:
            _add(int(val) - 1)
            _add(int(val) + 1)

    hints.sort(key=float)
    return hints


def _build_parameter_specs(
    raw_params: list[tuple[str, str]],
    boundary_hints: list[float | int],
) -> list[ParameterSpec]:
    specs: list[ParameterSpec] = []
    for name, c_type in raw_params:
        lname = name.lower()
        if c_type in {"double", "float"}:
            if any(k in lname for k in ("salary", "amount", "income", "price", "cost", "gross", "pay", "revenue", "balance")):
                pmin, pmax = 0.0, 10000000.0
            else:
                pmin, pmax = -10000.0, 10000.0
        else:
            if any(k in lname for k in ("regime", "mode", "code", "flag", "tier", "category")):
                small_ints = [int(h) for h in boundary_hints if float(h).is_integer() and 0 <= float(h) <= 10]
                pmin, pmax = 0, max(small_ints, default=2)
            elif any(k in lname for k in ("bucket", "divisor", "denom", "modulo", "count")):
                pmin, pmax = 0, 1000
            else:
                pmin, pmax = -1000, 1000
        specs.append(ParameterSpec(name=name, c_type=c_type, min=pmin, max=pmax))
    return specs


def generate_harness_c(
    function_name: str,
    return_type: str,
    parameters: list[ParameterSpec],
) -> str:
    """
    Generate a standalone scalar harness.c that links against the unmodified original .c file.
    Reads one whitespace-separated test case per line from stdin and prints one output per line.
    """
    if return_type not in SCALAR_TYPES:
        raise ValueError(f"Unsupported return type for scalar harness: {return_type}")
    for p in parameters:
        if p.c_type not in SCALAR_TYPES:
            raise ValueError(f"Unsupported parameter type for scalar harness: {p.c_type}")

    proto_params = ", ".join(f"{p.c_type} {p.name}" for p in parameters) if parameters else "void"
    decl_lines = [f"    {p.c_type} p_{i} = 0;" for i, p in enumerate(parameters)]
    scanf_fmt = " ".join(
        "%lf" if p.c_type in {"double", "float"} else ("%ld" if p.c_type == "long" else "%d")
        for p in parameters
    )
    scanf_args = ", ".join(f"&p_{i}" for i in range(len(parameters)))
    call_args = ", ".join(f"p_{i}" for i in range(len(parameters)))

    if return_type in {"double", "float"}:
        print_stmt = f'printf("%.6f\\n", (double){function_name}({call_args}));'
    elif return_type == "long":
        print_stmt = f'printf("%ld\\n", {function_name}({call_args}));'
    else:
        print_stmt = f'printf("%d\\n", {function_name}({call_args}));'

    if parameters:
        loop_block = f"""    while (fgets(line, sizeof(line), stdin) != NULL) {{
        if (line[0] == '\\n' || line[0] == '\\r' || line[0] == '\\0') {{
            continue;
        }}
        if (sscanf(line, "{scanf_fmt}", {scanf_args}) == {len(parameters)}) {{
            {print_stmt}
            fflush(stdout);
        }}
    }}"""
    else:
        loop_block = f"""    {print_stmt}
    fflush(stdout);"""

    decls = "\n".join(decl_lines)
    return f"""/* Auto-generated VeriModern differential test harness */
#include <stdio.h>
#include <stdlib.h>

extern {return_type} {function_name}({proto_params});

int main(void) {{
    char line[4096];
{decls}
{loop_block}
    return 0;
}}
"""


def analyze_c_module(c_code: str, module_name: str = "module.c") -> ModuleAnalysis:
    """
    Parse a C source module with tree-sitter-c:
      - Strips UTF-8 BOM and normalizes CRLF -> LF so line numbers stay exact.
      - Scrubs dummy secrets in a separate copy (preserving original_c_code untouched).
      - Splits functions with 1-based [start_line, end_line] ranges.
      - Runs the upfront side-effect security gate.
      - Extracts input contracts matching contracts/input_contract.schema.json.
      - Generates scalar harness.c for pure, scalar-signature functions.
    """
    c_code = c_code.lstrip("\ufeff").replace("\r\n", "\n").replace("\r", "\n")
    scrubbed_code, scrubbed_secrets = scrub_secrets(c_code)
    source_bytes = c_code.encode("utf-8")
    scrubbed_lines = scrubbed_code.splitlines()

    parser = Parser(C_LANGUAGE)
    tree = parser.parse(source_bytes)
    root = tree.root_node

    functions: list[FunctionAnalysis] = []
    scrubbed_summaries = [s.to_summary() for s in scrubbed_secrets]

    for child in _walk(root):
        if child.type != "function_definition":
            continue
        start_line = child.start_point[0] + 1
        end_line = child.end_point[0] + 1
        func_name = _extract_function_name(child, source_bytes)
        return_type = _extract_return_type(child, source_bytes)
        raw_params, params_scalar = _extract_parameters(child, source_bytes)
        side_effects = _detect_side_effects(child, source_bytes)
        func_c_code = _node_text(child, source_bytes)
        func_scrubbed = "\n".join(scrubbed_lines[start_line - 1 : end_line])

        has_float_params = any(t in {"double", "float"} for _, t in raw_params)
        boundary_hints = _extract_boundary_hints(child, source_bytes, has_float_params)
        param_specs = _build_parameter_specs(raw_params, boundary_hints)

        is_scalar_supported = params_scalar and return_type in SCALAR_TYPES
        status = "MANUAL_STUB_REQUIRED" if side_effects else "PURE"

        contract: dict[str, Any] = {
            "module": module_name,
            "function_name": func_name,
            "return_type": return_type,
            "c_line_range": [start_line, end_line],
            "side_effects": [s.to_dict() for s in side_effects],
            "scrubbed_secrets": scrubbed_summaries,
            "parameters": [p.to_dict() for p in param_specs],
            "boundary_hints": boundary_hints,
        }

        harness_code: str | None = None
        if status == "PURE" and is_scalar_supported:
            harness_code = generate_harness_c(func_name, return_type, param_specs)

        functions.append(
            FunctionAnalysis(
                name=func_name,
                return_type=return_type,
                c_line_range=[start_line, end_line],
                c_code=func_c_code,
                scrubbed_c_code=func_scrubbed,
                parameters=param_specs,
                side_effects=side_effects,
                boundary_hints=boundary_hints,
                status=status,
                contract=contract,
                harness_code=harness_code,
                is_scalar_supported=is_scalar_supported,
            )
        )

    has_side_effects = any(bool(f.side_effects) for f in functions)
    if not functions:
        module_status = "NO_FUNCTIONS"
    elif all(f.status == "MANUAL_STUB_REQUIRED" for f in functions):
        module_status = "MANUAL_STUB_REQUIRED"
    else:
        module_status = "READY"

    return ModuleAnalysis(
        module_name=module_name,
        original_c_code=c_code,
        scrubbed_c_code=scrubbed_code,
        scrubbed_secrets=scrubbed_secrets,
        functions=functions,
        has_side_effects=has_side_effects,
        status=module_status,
    )

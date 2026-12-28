"""
Verification test for 2,000-case single-process batch sandbox execution and gcov coverage.
Run from repo root: python sandbox/test_sandbox.py
"""

from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from sandbox.runner import run_verification  # noqa: E402

C_SOURCE = """\
int ledger_div_mod(int a, int b) {
    if (b == 0) {
        return 0;
    }
    int q = a / b;
    int r = a % b;
    return q * 10 + r;
}
"""

HARNESS_C = """\
#include <stdio.h>
int ledger_div_mod(int a, int b);

int main(void) {
    int a, b;
    while (scanf("%d %d", &a, &b) == 2) {
        printf("%d\\n", ledger_div_mod(a, b));
    }
    return 0;
}
"""

FUNC_SPEC = {
    "module": "ledger_modulo.c",
    "function_name": "ledger_div_mod",
    "return_type": "int",
    "boundaries": [0],
    "parameters": [
        {"name": "a", "c_type": "int"},
        {"name": "b", "c_type": "int"},
    ],
}

BUGGY_PYTHON = """\
def ledger_div_mod(a: int, b: int) -> int:
    if b == 0:
        return 0
    q = a // b
    r = a % b
    return q * 10 + r
"""

FIXED_PYTHON = """\
import math

def ledger_div_mod(a: int, b: int) -> int:
    if b == 0:
        return 0
    q = int(a / b)
    r = int(math.fmod(a, b))
    return q * 10 + r
"""

PAYROLL_HARNESS_C = """\
#include <stdio.h>
double compute_annual_tax(double gross_salary, int regime_code);

int main(void) {
    double gross_salary;
    int regime_code;
    while (scanf("%lf %d", &gross_salary, &regime_code) == 2) {
        printf("%.6f\\n", compute_annual_tax(gross_salary, regime_code));
    }
    return 0;
}
"""

PAYROLL_PYTHON = """\
import math

def compute_annual_tax(gross_salary: float, regime_code: int) -> float:
    taxable = float(gross_salary)
    raw_tax = 0.0
    surcharge = 0.0
    if taxable <= 0.0:
        return 0.0
    if regime_code == 0:
        taxable = taxable - 50000.0
        if taxable <= 0.0:
            return 0.0
    if taxable <= 99999.99:
        raw_tax = 0.0
    elif taxable < 100000.0:
        raw_tax = (taxable - 99999.99) * 0.05
    elif taxable <= 500000.0:
        raw_tax = (taxable - 100000.0) * 0.10 + 2500.0
    else:
        raw_tax = 42500.0 + (taxable - 500000.0) * 0.20
    if regime_code == 2 and taxable > 500000.0:
        surcharge = raw_tax * 0.05
    return float(math.floor((raw_tax + surcharge) + 0.5))
"""


def main() -> None:
    print("1) Running buggy Python (a // b) with test_count=2000...")
    buggy_res = run_verification(
        harness_c=HARNESS_C,
        python_code=BUGGY_PYTHON,
        func_spec=FUNC_SPEC,
        test_count=2000,
        original_c_code=C_SOURCE,
    )
    print(
        f"   status={buggy_res.get('status')} passed={buggy_res.get('passed')}/{buggy_res.get('total')} "
        f"runtime_ms={buggy_res.get('runtime_ms')} gcov={buggy_res.get('gcov_percent')}%"
    )
    failures = buggy_res.get("failures", [])
    assert buggy_res.get("total") == 2000, f"Expected 2000 total cases, got {buggy_res.get('total')}"
    assert buggy_res.get("failed", 0) > 0, "Expected buggy Python to fail!"
    has_neg7_3 = any(f.get("inputs") == {"a": -7, "b": 3} for f in failures)
    assert has_neg7_3, f"Expected (-7, 3) in top 5 simplest counterexamples, got: {failures}"
    print(f"   top simplest counterexamples: {failures[:2]}")

    print("2) Running fixed Python (int(a / b) + math.fmod) with test_count=2000...")
    fixed_res = run_verification(
        harness_c=HARNESS_C,
        python_code=FIXED_PYTHON,
        func_spec=FUNC_SPEC,
        test_count=2000,
        original_c_code=C_SOURCE,
    )
    print(
        f"   status={fixed_res.get('status')} passed={fixed_res.get('passed')}/{fixed_res.get('total')} "
        f"runtime_ms={fixed_res.get('runtime_ms')} gcov={fixed_res.get('gcov_percent')}%"
    )
    assert fixed_res.get("total") == 2000
    assert fixed_res.get("passed") == 2000, f"Expected 2000/2000 pass, got {fixed_res}"
    assert fixed_res.get("gcov_percent", 0) > 0, f"Expected gcov_percent > 0, got {fixed_res.get('gcov_percent')}"

    payroll_c = (ROOT / "samples" / "payroll_tax.c").read_text(encoding="utf-8")
    payroll_spec = {
        "module": "payroll_tax.c",
        "function_name": "compute_annual_tax",
        "return_type": "double",
        "source_code": payroll_c,
        "parameters": [
            {"name": "gross_salary", "c_type": "double"},
            {"name": "regime_code", "c_type": "int"},
        ],
    }

    for cnt in (50, 500):
        print(f"3) Running payroll_tax.c with test_count={cnt}...")
        p_res = run_verification(
            harness_c=PAYROLL_HARNESS_C,
            python_code=PAYROLL_PYTHON,
            func_spec=payroll_spec,
            test_count=cnt,
            original_c_code=payroll_c,
        )
        print(
            f"   status={p_res.get('status')} passed={p_res.get('passed')}/{p_res.get('total')} "
            f"gcov={p_res.get('gcov_percent')}% runtime_ms={p_res.get('runtime_ms')} "
            f"uncovered_lines={p_res.get('uncovered_lines')}"
        )
        assert p_res.get("passed") == cnt

    print("ALL SANDBOX & COVERAGE CHECKS PASSED!")


if __name__ == "__main__":
    main()

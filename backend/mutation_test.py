"""
VeriModern Oracle Mutation Testing Benchmark (backend/mutation_test.py).

Injects 20 realistic semantic bugs into verified Python translations of
payroll_tax.c and ledger_modulo.c, then runs BOTH:
  - Compile-Only / Syntax Check Baseline (ast.parse)
  - VeriModern Differential Oracle (live compiled gcc binary + 50+ contract vectors)

Outputs exact measured Mutation Kill Rate (e.g., 20/20 vs 0/20).
"""

from __future__ import annotations

import ast
import json
import sys
import time
from pathlib import Path
from typing import Any

ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from sandbox.runner_client import run_differential_batch

SAMPLES_DIR = ROOT_DIR / "samples"
RESULTS_PATH = ROOT_DIR / "benchmarks" / "mutation_results.json"

PAYROLL_HARNESS = """#include <stdio.h>
extern double compute_annual_tax(double gross_salary, int regime_code);
int main(void) {
    char line[4096];
    double p_0 = 0; int p_1 = 0;
    while (fgets(line, sizeof(line), stdin) != NULL) {
        if (sscanf(line, "%lf %d", &p_0, &p_1) == 2) {
            printf("%.6f\\n", compute_annual_tax(p_0, p_1));
            fflush(stdout);
        }
    }
    return 0;
}
"""

LEDGER_HARNESS = """#include <stdio.h>
extern int compute_bucket_checksum(int delta_amount, int num_buckets);
int main(void) {
    char line[4096];
    int p_0 = 0; int p_1 = 0;
    while (fgets(line, sizeof(line), stdin) != NULL) {
        if (sscanf(line, "%d %d", &p_0, &p_1) == 2) {
            printf("%d\\n", compute_bucket_checksum(p_0, p_1));
            fflush(stdout);
        }
    }
    return 0;
}
"""

GOOD_PAYROLL_PY = """import math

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

GOOD_LEDGER_PY = """import math

def compute_bucket_checksum(delta_amount: int, num_buckets: int) -> int:
    if num_buckets == 0:
        return 0
    quotient = int(delta_amount / num_buckets)
    remainder = int(math.fmod(delta_amount, num_buckets))
    checksum = (quotient * 31) + remainder
    if delta_amount < 0 and remainder != 0:
        checksum -= 7
    return checksum
"""

MUTANTS: list[dict[str, str]] = [
    # 10 realistic payroll_tax.c mutants
    {"id": "M01", "module": "payroll_tax.c", "category": "Rounding", "desc": "Use Python banker's round() instead of floor(x + 0.5)", "find": "math.floor((raw_tax + surcharge) + 0.5)", "replace": "round(raw_tax + surcharge)"},
    {"id": "M02", "module": "payroll_tax.c", "category": "Boundary", "desc": "Flip slab boundary <= 99999.99 to < 99999.99", "find": "if taxable <= 99999.99:", "replace": "if taxable < 99999.99:"},
    {"id": "M03", "module": "payroll_tax.c", "category": "Boundary", "desc": "Flip slab boundary <= 500000.0 to < 500000.0", "find": "elif taxable <= 500000.0:", "replace": "elif taxable < 500000.0:"},
    {"id": "M04", "module": "payroll_tax.c", "category": "Constant", "desc": "Wrong standard deduction (40000 instead of 50000)", "find": "taxable = taxable - 50000.0", "replace": "taxable = taxable - 40000.0"},
    {"id": "M05", "module": "payroll_tax.c", "category": "Rate", "desc": "Wrong top-bracket rate (0.25 instead of 0.20)", "find": "(taxable - 500000.0) * 0.20", "replace": "(taxable - 500000.0) * 0.25"},
    {"id": "M06", "module": "payroll_tax.c", "category": "Rate", "desc": "Wrong mid-bracket rate (0.12 instead of 0.10)", "find": "(taxable - 100000.0) * 0.10", "replace": "(taxable - 100000.0) * 0.12"},
    {"id": "M07", "module": "payroll_tax.c", "category": "Condition", "desc": "Drop surcharge check (regime_code == 2 -> >= 1)", "find": "if regime_code == 2 and taxable > 500000.0:", "replace": "if regime_code >= 1 and taxable > 500000.0:"},
    {"id": "M08", "module": "payroll_tax.c", "category": "Constant", "desc": "Drop surcharge completely (0.05 -> 0.0)", "find": "surcharge = raw_tax * 0.05", "replace": "surcharge = raw_tax * 0.0"},
    {"id": "M09", "module": "payroll_tax.c", "category": "Constant", "desc": "Wrong base slab offset (2500.0 -> 2000.0)", "find": "+ 2500.0", "replace": "+ 2000.0"},
    {"id": "M10", "module": "payroll_tax.c", "category": "Truncation", "desc": "Use floor(x) without +0.5", "find": "math.floor((raw_tax + surcharge) + 0.5)", "replace": "math.floor(raw_tax + surcharge)"},
    # 10 realistic ledger_modulo.c mutants
    {"id": "M11", "module": "ledger_modulo.c", "category": "Division", "desc": "Use Python floor division // instead of C truncating int(a / b)", "find": "int(delta_amount / num_buckets)", "replace": "delta_amount // num_buckets"},
    {"id": "M12", "module": "ledger_modulo.c", "category": "Modulo", "desc": "Use Python positive % instead of C signed math.fmod", "find": "int(math.fmod(delta_amount, num_buckets))", "replace": "delta_amount % num_buckets"},
    {"id": "M13", "module": "ledger_modulo.c", "category": "Operator", "desc": "Flip checksum sign (+ remainder -> - remainder)", "find": "(quotient * 31) + remainder", "replace": "(quotient * 31) - remainder"},
    {"id": "M14", "module": "ledger_modulo.c", "category": "Constant", "desc": "Wrong hash multiplier (31 -> 37)", "find": "quotient * 31", "replace": "quotient * 37"},
    {"id": "M15", "module": "ledger_modulo.c", "category": "Constant", "desc": "Wrong negative penalty (-= 7 -> -= 5)", "find": "checksum -= 7", "replace": "checksum -= 5"},
    {"id": "M16", "module": "ledger_modulo.c", "category": "Condition", "desc": "Drop negative adjustment branch", "find": "if delta_amount < 0 and remainder != 0:", "replace": "if False:"},
    {"id": "M17", "module": "ledger_modulo.c", "category": "Condition", "desc": "Flip remainder != 0 to remainder == 0", "find": "if delta_amount < 0 and remainder != 0:", "replace": "if delta_amount < 0 and remainder == 0:"},
    {"id": "M18", "module": "ledger_modulo.c", "category": "Division", "desc": "Swap quotient/remainder operands", "find": "checksum = (quotient * 31) + remainder", "replace": "checksum = (remainder * 31) + quotient"},
    {"id": "M19", "module": "ledger_modulo.c", "category": "Operator", "desc": "Negate final checksum return", "find": "return checksum", "replace": "return -checksum"},
    {"id": "M20", "module": "ledger_modulo.c", "category": "Boundary", "desc": "Zero-bucket guard returns -1 instead of 0", "find": "if num_buckets == 0:\n        return 0", "replace": "if num_buckets == 0:\n        return -1"},
]


def run_mutation_benchmark(save_json: bool = True) -> dict[str, Any]:
    started = time.perf_counter()
    payroll_c = (SAMPLES_DIR / "payroll_tax.c").read_text(encoding="utf-8")
    ledger_c = (SAMPLES_DIR / "ledger_modulo.c").read_text(encoding="utf-8")

    payroll_contract = json.loads((ROOT_DIR / "contracts" / "input_contract.schema.json").read_text(encoding="utf-8"))
    payroll_contract["return_type"] = "double"
    ledger_contract = {
        "module": "ledger_modulo.c",
        "function_name": "compute_bucket_checksum",
        "return_type": "int",
        "c_line_range": [9, 26],
        "side_effects": [],
        "scrubbed_secrets": [],
        "parameters": [
            {"name": "delta_amount", "c_type": "int", "min": -1000, "max": 1000},
            {"name": "num_buckets", "c_type": "int", "min": 0, "max": 1000},
        ],
        "boundary_hints": [0, -1, 1],
    }

    outcomes: list[dict[str, Any]] = []
    oracle_killed = 0
    compile_only_killed = 0

    for m in MUTANTS:
        is_payroll = m["module"] == "payroll_tax.c"
        base_py = GOOD_PAYROLL_PY if is_payroll else GOOD_LEDGER_PY
        mutated_py = base_py.replace(m["find"], m["replace"], 1)
        assert mutated_py != base_py, f"Mutant {m['id']} failed to apply!"

        # Compile-only baseline: only checks Python syntax validity
        try:
            ast.parse(mutated_py)
            compile_caught = False
        except SyntaxError:
            compile_caught = True
        if compile_caught:
            compile_only_killed += 1

        # VeriModern Differential Oracle
        res = run_differential_batch(
            module_name=m["module"],
            original_c_code=payroll_c if is_payroll else ledger_c,
            harness_code=PAYROLL_HARNESS if is_payroll else LEDGER_HARNESS,
            python_code=mutated_py,
            contract=payroll_contract if is_payroll else ledger_contract,
        )
        killed = res.get("status") != "VERIFIED"
        if killed:
            oracle_killed += 1

        outcomes.append(
            {
                "id": m["id"],
                "module": m["module"],
                "category": m["category"],
                "description": m["desc"],
                "compile_only_caught": compile_caught,
                "verimodern_killed": killed,
                "pass_count": res.get("pass_count", 0),
                "total_tests": res.get("total_tests", 0),
                "counterexample": res.get("counterexample"),
            }
        )

    total = len(MUTANTS)
    report = {
        "total_mutants": total,
        "verimodern_killed": oracle_killed,
        "verimodern_kill_rate_pct": round((oracle_killed / total) * 100, 1),
        "compile_only_killed": compile_only_killed,
        "compile_only_kill_rate_pct": round((compile_only_killed / total) * 100, 1),
        "elapsed_ms": round((time.perf_counter() - started) * 1000),
        "mutants": outcomes,
    }
    if save_json:
        RESULTS_PATH.parent.mkdir(parents=True, exist_ok=True)
        RESULTS_PATH.write_text(json.dumps(report, indent=2), encoding="utf-8")
    return report


if __name__ == "__main__":
    rep = run_mutation_benchmark(save_json=True)
    print(f"Mutation Kill Rate: VeriModern={rep['verimodern_killed']}/{rep['total_mutants']} ({rep['verimodern_kill_rate_pct']}%) vs Compile-Only={rep['compile_only_killed']}/{rep['total_mutants']} ({rep['compile_only_kill_rate_pct']}%) in {rep['elapsed_ms']} ms")

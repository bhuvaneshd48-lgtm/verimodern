"""Verification suite for the VeriModern parser pipeline."""

from __future__ import annotations

import pathlib
import sys

PARSER_DIR = pathlib.Path(__file__).resolve().parent
ROOT_DIR = PARSER_DIR.parent
SAMPLES_DIR = ROOT_DIR / "samples"

if str(PARSER_DIR) not in sys.path:
    sys.path.insert(0, str(PARSER_DIR))

from analyzer import analyze_c_source  # noqa: E402

INLINE_SAMPLES: dict[str, str] = {
    "inline_pure.c": (
        '#define API_KEY "FAKE_KEY_12345"\n'
        "int add_nums(int a, int b) {\n"
        "    return a + b;\n"
        "}\n"
    ),
    "inline_io.c": (
        "#include <stdio.h>\n"
        "int log_item(int id) {\n"
        '    FILE *fp = fopen("test.log", "a");\n'
        "    fclose(fp);\n"
        "    return id;\n"
        "}\n"
    ),
}


def load_samples() -> dict[str, str]:
    c_files = sorted(SAMPLES_DIR.glob("*.c")) if SAMPLES_DIR.exists() else []
    if not c_files:
        return INLINE_SAMPLES
    return {p.name: p.read_text(encoding="utf-8") for p in c_files}


def main() -> int:
    samples = load_samples()
    all_passed = True

    print(f"Running VeriModern parser checks on {len(samples)} sample(s)...\n")

    for name, source in samples.items():
        result = analyze_c_source(source)
        funcs = result["functions"]
        redactions = result["redactions"]
        stubs = result["flagged_stubs"]
        primary = result["primary_function"]
        harness = result["harness_c"]

        checks = {
            "has_function": len(funcs) > 0,
            "has_primary": primary is not None,
            "has_harness": "int main(int argc, char *argv[])" in harness,
            "no_raw_secret_leak": (
                "REDACTED_SECRET_" in result["scrubbed_c"] if redactions else True
            ),
        }

        if name == "payroll_tax.c":
            checks["secret_scrubbed"] = len(redactions) >= 1
            checks["fn_name"] = primary is not None and primary["name"] == "compute_annual_tax"
            checks["pure"] = primary is not None and primary["is_pure"] is True
        elif name == "ledger_modulo.c":
            checks["fn_name"] = (
                primary is not None and primary["name"] == "compute_bucket_checksum"
            )
            checks["pure"] = primary is not None and primary["is_pure"] is True
        elif name == "legacy_io_audit.c":
            checks["io_flagged"] = len(stubs) >= 2 and all(
                s["status"] == "MANUAL STUB REQUIRED" for s in stubs
            )
            checks["marked_impure"] = (
                primary is not None and primary["is_pure"] is False
            )

        passed = all(checks.values())
        if not passed:
            all_passed = False

        status = "PASS" if passed else "FAIL"
        print(f"[{status}] {name}")
        print(
            f"       functions={len(funcs)}, redactions={len(redactions)}, "
            f"flagged_stubs={len(stubs)}, primary={primary['name'] if primary else None}"
        )
        if not passed:
            failed = [k for k, v in checks.items() if not v]
            print(f"       failed checks: {failed}")

    print("\nOverall:", "PASS" if all_passed else "FAIL")
    return 0 if all_passed else 1


if __name__ == "__main__":
    raise SystemExit(main())

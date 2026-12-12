# Parser Module — AST Security Gate, Secret Scrubber & Contract Extractor

**Owner:** Aditya Kumar Gupta  
**Branch:** `feat/aditya-parser`  
**Strict Scope:** Only modify files inside `parser/` (never edit `sandbox/`, `backend/`, or `frontend/`).

---

## Mission

Build `parser/c_analyzer.py` using `tree-sitter` and `tree-sitter-c` so VeriModern never blindly sends unsafe C or dummy credentials to Gemini, and always extracts an accurate test contract and C compilation harness.

---

## Required Deliverables

1. **`parser/c_analyzer.py`** exposing clean functions/dataclasses (re-exported in `parser/__init__.py`) for `backend/` to import:
   - **Function AST Splitter:** Parse `.c` files with `tree-sitter-c` and split them into individual functions with exact 1-based `[start_line, end_line]` ranges.
   - **Upfront Side-Effect Security Gate:** Scan call expressions inside each function for unsupported file/network/OS/DB side effects:
     - `fopen`, `fclose`, `socket`, `connect`, `system`, `EXEC SQL` (plus related wrappers if encountered).
     - Any function containing these calls MUST be flagged upfront as `MANUAL STUB REQUIRED` with the exact call name and line number, and excluded from AI translation / differential fuzzing.
   - **Local Secret Scrubber:**
     - Detect dummy credentials/API keys (e.g., `#define DUMMY_API_KEY "TEST_FAKE_PAYROLL_KEY_998877"` or string literals/identifiers matching `KEY`, `SECRET`, `TOKEN`, `PASSWORD`, `CREDENTIAL`).
     - Replace secret values with `__REDACTED_SECRET_1__`, `__REDACTED_SECRET_2__`, etc. in a **scrubbed copy** sent to Gemini.
     - **CRITICAL:** Always preserve the **unmodified original C source** locally for `gcc` compilation inside the Docker sandbox.
     - Record every replacement in `scrubbed_secrets` (e.g., `"DUMMY_API_KEY -> __REDACTED_SECRET_1__"`).
   - **Input Contract Extractor:**
     - Emit JSON matching [`contracts/input_contract.schema.json`](../contracts/input_contract.schema.json):
       - `module`, `function_name`, `c_line_range`, `side_effects`, `scrubbed_secrets`
       - `parameters`: parameter names and C types (`int`, `long`, `double`) with sensible default min/max bounds
       - `boundary_hints`: numeric threshold constants extracted from `if` / `else if` / `switch` / comparison AST nodes (e.g. `0.0`, `99999.99`, `100000.0`, `500000.0`) plus neighboring epsilon values (`val - 1`, `val`, `val + 1`).
   - **Scalar `harness.c` Generator:**
     - Support scalar-only signatures (`int`, `long`, `double`).
     - Generate a standalone `harness.c` that `#include`s or links against the original `.c` file, reads space-separated test inputs from `stdin` (one test case per line or EOF loop), invokes the target C function, and prints formatted return values to `stdout` (`%d` for `int`, `%ld` for `long`, `%.10g` or `%.6f` for `double` — coordinate exact format with Sneha in `sandbox/README_TASK.md`).

---

## Verification Checklist Before Opening PR

- [ ] `samples/payroll_tax.c` scrubs `DUMMY_API_KEY` -> `__REDACTED_SECRET_1__` in scrubbed text while original C retains the `#define`, and extracts boundary hints `[0.0, 99999.99, 100000.0, 500000.0]`.
- [ ] `samples/ledger_modulo.c` extracts `compute_bucket_checksum(int delta_amount, int num_buckets)` with zero side effects and generates a valid `harness.c`.
- [ ] `samples/legacy_io_audit.c` flags `reconcile_audit_batch` upfront as `MANUAL STUB REQUIRED` citing `fopen`, `fclose`, and `socket`.
- [ ] Generated `harness.c` compiles cleanly with `gcc -O0 --coverage` against the unmodified C file (remember `-lm` when `<math.h>` is used).

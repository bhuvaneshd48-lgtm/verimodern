# Backend Module — FastAPI Orchestrator, AI Repair Loop & Ed25519 Proof

**Owner:** Nidhi Teresa Paul  
**Branch:** `feat/nidhi-backend`  
**Strict Scope:** Only modify files inside `backend/` (and generate/commit `keys/ed25519_pub.pem` via your keygen script; never edit `parser/`, `sandbox/`, or `frontend/`).

---

## Mission

Build the FastAPI orchestration engine in `backend/main.py` that ties together Aditya's `parser/`, Gemini structured translation & bounded 3-retry auto-repair, Sneha's Docker `sandbox/`, and Ed25519 cryptographic signing.

---

## Required Deliverables

1. **FastAPI App (`backend/main.py`)**
   - CORS enabled for `http://localhost:5173`.
   - **`POST /api/analyze`**
     - Accepts uploaded or sample `.c` file plus a transparently labeled `use_regression_fixture: bool` toggle.
     - Pipeline: `parser` → Gemini Call #1 → `sandbox` → bounded 3-retry Gemini Call #2 repair loop → Ed25519-signed manifest matching [`contracts/manifest.schema.json`](../contracts/manifest.schema.json).
     - Returns JSON matching [`contracts/mock_api_response.json`](../contracts/mock_api_response.json) so the frontend works seamlessly.
   - **`POST /api/custom-run`**
     - Executes a judge's custom scalar input live through both the compiled C binary and repaired Python 3 inside the Docker sandbox, returning both outputs, match status, and latency.
   - **`POST /api/optimize`** *(Optional Post-Verification Pass)*
     - **Gate:** Runs **ONLY** after a function has already reached **`50/50 Verified`** (rejects unverified, `MANUAL_STUB_REQUIRED`, or `NEEDS_REVIEW` functions with HTTP `409 Conflict`).
     - Prompts Gemini for a cleaner, faster, idiomatic Python 3 refactoring pass without changing observable behavior.
     - Re-runs the **exact same 50 Docker differential tests** against the candidate optimization inside `sandbox/`.
     - **Accept-only-on-50/50 rule:** Accepts and returns the optimized code **only** if it still scores `50/50`; otherwise discards the candidate and retains the previously verified Python 3 implementation (`optimization_verified: false`).
     - Returns JSON matching the optional optimization fields in [`contracts/mock_api_response.json`](../contracts/mock_api_response.json):
       ```json
       {
         "optimized_code": "...",
         "optimization_verified": true,
         "optimization_notes": ["Collapsed redundant state initialization...", "..."]
       }
       ```
   - **`POST /api/verify-manifest`**
     - Canonicalizes the manifest payload (excluding `signature.signature_b64`), verifies the Ed25519 signature against the separately pinned `keys/ed25519_pub.pem`, and **rejects any 1-byte tampered manifest**.

2. **Important Prompt Rule (Gemini Call #1 vs. Call #2)**
   - **Call #1 (Initial Translation):** Keep it a **standard, plain C-to-Python structured JSON translation prompt** returning `{ "modern_code": "...", "line_map": [...] }`. Do NOT front-load C-quirk hints in Call #1 so real Pass@1 semantic bugs (`round()` banker's rounding, `//` floor division, `%` positive modulo) surface naturally for the demo!
   - **Call #2 (Bounded 3-Retry Repair Loop):** Only inject C-semantics guidance (truncating division `int(a / b)`, signed remainder `math.fmod`, half-away-from-zero rounding `math.floor(x + 0.5)`) during Call #2 repair when the sandbox returns a failing counterexample:
     - **Tries 1–2:** Surgical patch using the exact failing counterexample (`inputs`, `c_output`, `py_output`).
     - **Try 3:** Fresh-slate rewrite from the scrubbed C function + counterexample history.
     - **After 3 failed tries:** Stop and emit a structured **Diagnostic Escalation Packet** (`status: "NEEDS_REVIEW"`).

3. **Ed25519 Keygen Helper (`backend/keygen.py`)**
   - Generates an Ed25519 keypair:
     - Writes `keys/ed25519_priv.pem` (gitignored).
     - Writes `keys/ed25519_pub.pem` (committed to repo, pinned `trusted_key_id`: `"strawhats-round2-pinned-ed25519"`).

---

## Verification Checklist Before Opening PR

- [ ] `uvicorn main:app --reload --port 8000` boots cleanly and `/health` returns `200 OK`.
- [ ] `python backend/keygen.py` creates `keys/ed25519_priv.pem` (ignored by git) and `keys/ed25519_pub.pem` (tracked by git).
- [ ] `POST /api/analyze` detects Pass@1 mismatch on `payroll_tax.c` and `ledger_modulo.c`, auto-repairs within <= 3 tries, and exports a signed manifest.
- [ ] `POST /api/analyze` stops immediately at AST gate for `legacy_io_audit.c` with `MANUAL_STUB_REQUIRED` without calling Gemini.
- [ ] `POST /api/optimize` rejects functions that are not `50/50 Verified`, accepts candidate optimizations **only** when all 50 Docker differential tests still pass, and returns `optimized_code`, `optimization_verified: true`, and `optimization_notes`.
- [ ] `POST /api/verify-manifest` returns `valid: true` on unmodified manifests and `valid: false` if a single byte (e.g. `pass_count` or `gcov_c_branch_coverage_pct`) is altered.

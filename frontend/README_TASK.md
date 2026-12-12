# Frontend Module — 3-Panel Verification Studio UI

**Owner:** Bhuvanesh D  
**Branch:** `feat/bhuvanesh-frontend`  
**Strict Scope:** Only modify files inside `frontend/` (never edit `parser/`, `sandbox/`, or `backend/`).

---

## Mission

Build the 3-Panel VeriModern Verification Studio in Vite + React + Tailwind CSS so judges can inspect legacy C vs. Python 3 line mappings, watch differential verification and auto-repair in action, test custom inputs live, and verify Ed25519 cryptographic proofs.

---

## Visual Theme & Stack

- **Theme Palette:**
  - Background / Surface: Dark Obsidian `#0B0F19` (cards `#111827`, subtle borders `#1F2937`)
  - Crimson (Mismatch / Fail / Manual Stub): `#EF4444`
  - Amber (Auto-Repair / Scrubbed Secret Warning): `#F59E0B`
  - Emerald (Verified / 50/50 Pass / Valid Signature): `#10B981`
- **Libraries:** `@monaco-editor/react`, `animejs`, `lucide-react`, Tailwind CSS.
- **Mock-First + 1-Line Backend Switch:**
  - Develop and test immediately against [`../contracts/mock_api_response.json`](../contracts/mock_api_response.json).
  - Support a 1-line `.env` switch (`VITE_API_BASE_URL=http://localhost:8000`) to seamlessly call live FastAPI endpoints (`POST /api/analyze`, `POST /api/custom-run`, `POST /api/verify-manifest`).

---

## Required 3-Panel Layout

### 1. Left Panel — Sample Navigator & Function Tree
- **Sample Selector:** One-click pills/cards for `payroll_tax.c`, `ledger_modulo.c`, and `legacy_io_audit.c`.
- **Upload `.c` File:** Drag-and-drop / file picker to analyze custom legacy C files.
- **Clickable Function Tree:** Lists each function from `functions[]` with color-coded status badges:
  - `Verified` (Emerald)
  - `Auto-Fixed` (Amber/Emerald)
  - `Manual Stub Required` (Crimson)
  - `Needs Review` (Crimson)

### 2. Center Panel — Side-by-Side Monaco Diff & Secret Scrubber Banner
- **Secret Scrubbed Banner:** Prominent banner above the editor whenever `scrubbed_secrets` is non-empty, displaying which dummy keys (e.g. `DUMMY_API_KEY -> __REDACTED_SECRET_1__`) were redacted locally before calling Gemini.
- **Side-by-Side Monaco Editor:** Legacy C on the left, modernized Python 3 on the right.
- **Interactive `line_map` Highlighting:** Clicking any Python code block highlights the corresponding legacy C lines (`c_lines`) using Monaco decorations.
- **Counterexample Callout:** When `counterexample` is present, show the exact failing input and Pass@1 vs. repaired Python output.

### 3. Right Panel — Live Oracle Console & Cryptographic Proof
- **Animated Test Counter (`animejs`):** Smoothly animates `0/50 -> 50/50` differential tests passing.
- **Real `gcov` Branch Coverage Bar:** Displays `gcov_pct` (e.g. `94.7%`) and measured wall-clock `latency_ms`.
- **Judge Custom Input Box:** Dynamic form inputs matching the active function's parameters that hit `POST /api/custom-run` and display live C vs. Python output side-by-side.
- **Cryptographic Manifest Controls:**
  - **Download Manifest** button (exports signed `manifest.json`).
  - **Verify / 1-Byte Tamper Test** button: verifies the manifest against the pinned Ed25519 public key via `POST /api/verify-manifest`, and lets judges flip 1 byte of the manifest in-browser to prove tampering is immediately rejected.

---

## Verification Checklist Before Opening PR

- [ ] `npm install && npm run dev` starts cleanly with zero console errors.
- [ ] All 3 sample modules render from `contracts/mock_api_response.json` when `VITE_API_BASE_URL` is unset.
- [ ] Clicking Python lines highlights mapped C lines in Monaco.
- [ ] `animejs` test counter, `gcov` bar, Custom Input Box, Download Manifest, and 1-Byte Tamper Test all work end-to-end with `VITE_API_BASE_URL=http://localhost:8000`.

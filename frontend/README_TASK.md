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
- **Pure-CSS GPU Animated Background:**
  - Render a subtle animated dot-grid + radial glow backdrop using pure CSS (`transform` and `opacity` keyframes only — zero JS canvas/WebGL loops) for consistent 60 FPS across desktop and mobile.
- **Libraries:** `@monaco-editor/react` (desktop), `prism-react-renderer` (mobile), `animejs`, `lucide-react`, Tailwind CSS.
- **Mock-First + 1-Line Backend Switch:**
  - Develop and test immediately against [`../contracts/mock_api_response.json`](../contracts/mock_api_response.json).
  - Support a 1-line `.env` switch (`VITE_API_BASE_URL=http://localhost:8000`) to seamlessly call live FastAPI endpoints (`POST /api/analyze`, `POST /api/custom-run`, `POST /api/optimize`, `POST /api/verify-manifest`).

---

## Default View — User-POV Experience & Engineer Mode

- **User-POV Default View:**
  - Open to a clean, jargon-free layout centered on a **1-click `.c` file upload** (plus sample module pills) so non-technical reviewers and executives get value immediately.
  - **Top Executive Trust Card:** Pinned summary card at the top displaying:
    - **Verified Status** (`Verified`, `Auto-Fixed`, `Manual Stub Required`, or `Needs Review`)
    - **Tests Passed** (`50/50` differential checks)
    - **Secrets Scrubbed** (count of local redactions made before AI calls)
    - **Bugs Auto-Fixed** (count of semantic mismatches repaired)
    - **`gcov` %** (real C branch coverage percentage)
- **Collapsible "Engineer Mode" Toggle:**
  - Hidden/collapsed by default to keep the User-POV clean.
  - Expanding reveals raw API JSON payloads, AST function metadata/side-effect gates, and raw Docker sandbox execution logs.

---

## Responsive Code Viewer Strategy

- **Desktop (`>= 768px`):** Full side-by-side **Monaco Diff** editor (Legacy C on the left, modernized Python 3 on the right) with interactive `line_map` decorations.
- **Mobile (`< 768px`):** Lightweight tabbed **`prism-react-renderer`** code viewer (switching cleanly between `Legacy C` and `Python 3` tabs) instead of Monaco so phones stay fast and never lag.

---

## Required 3-Panel Layout

### 1. Left Panel — Sample Navigator & Function Tree
- **Sample Selector:** One-click pills/cards for `payroll_tax.c`, `ledger_modulo.c`, and `legacy_io_audit.c`.
- **Upload `.c` File:** Clean 1-click upload button + drag-and-drop zone to analyze custom legacy C files.
- **Clickable Function Tree:** Lists each function from `functions[]` with color-coded status badges:
  - `Verified` (Emerald)
  - `Auto-Fixed` (Amber/Emerald)
  - `Manual Stub Required` (Crimson)
  - `Needs Review` (Crimson)

### 2. Center Panel — Responsive Code Diff & Secret Scrubber Banner
- **Secret Scrubbed Banner:** Prominent banner above the code viewer whenever `scrubbed_secrets` is non-empty, displaying which dummy keys (e.g. `DUMMY_API_KEY -> __REDACTED_SECRET_1__`) were redacted locally before calling Gemini.
- **Desktop (`>= 768px`) — Side-by-Side Monaco Diff:** Legacy C on the left, modernized Python 3 on the right, with interactive `line_map` highlighting (clicking any Python code block highlights the corresponding C lines `c_lines` using Monaco decorations).
- **Mobile (`< 768px`) — Tabbed `prism-react-renderer` Viewer:** Lightweight syntax-highlighted tab toggle between Legacy C and Python 3 (zero heavy editor bundles loaded on mobile viewports).
- **Counterexample Callout:** When `counterexample` is present, show the exact failing input and Pass@1 vs. repaired Python output.
- **Optional Optimize Pass Toggle:** After a function reaches `50/50 Verified`, surface a button to trigger `POST /api/optimize` and preview `optimized_code` + `optimization_notes` once `optimization_verified: true`.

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
- [ ] Default User-POV view shows 1-click upload, top Executive Trust Card (Verified status, 50/50 tests, secrets scrubbed, bugs auto-fixed, `gcov` %), and collapsed **Engineer Mode** toggle.
- [ ] Expanding **Engineer Mode** reveals raw JSON, AST metadata, and Docker sandbox logs.
- [ ] Pure-CSS animated dot-grid + radial glow background uses only `transform`/`opacity` keyframes (60 FPS).
- [ ] Desktop (`>= 768px`) renders full Monaco Diff with interactive `line_map` highlighting; mobile (`< 768px`) renders lightweight tabbed `prism-react-renderer` viewer with no lag.
- [ ] `animejs` test counter, `gcov` bar, Custom Input Box, optional Optimize pass, Download Manifest, and 1-Byte Tamper Test all work end-to-end with `VITE_API_BASE_URL=http://localhost:8000`.

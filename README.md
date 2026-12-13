# VeriModern

> **Verified AI Modernization of Legacy C Code to Python 3 — VeriModern never lets AI grade its own homework.**
>
> **CODE RED '26 — Track 1: Niveus Solutions PS 01** | **Team StrawHats** (BMSIT&M Bengaluru)

VeriModern parses legacy C modules (100–500 LOC) with `tree-sitter-c`, quarantines side-effecting I/O/network/DB functions upfront as `MANUAL STUB REQUIRED`, scrubs dummy secrets locally before calling Gemini (while retaining unmodified original C locally for compilation), translates clean functions to Python 3 with an exact `line_map`, compiles the real C binary with `gcc -O0 --coverage` inside a single hardened Docker sandbox, runs 50+ contract-guided boundary and random inputs side-by-side against Python 3, auto-repairs semantic mismatches in a bounded 3-retry loop, and exports an **Ed25519-signed SHA-256 Verification Manifest** verified against a separately pinned public key (`keys/ed25519_pub.pem`).

---

## The 5-Step Verification Pipeline

1. **AST Security Gate & Secret Scrubber (`parser/`)**
   - Splits `.c` files into functions with exact `[start_line, end_line]` using `tree-sitter-c`.
   - Flags `fopen`, `fclose`, `socket`, `connect`, `system`, `EXEC SQL` as `MANUAL STUB REQUIRED`.
   - Replaces dummy secrets with `__REDACTED_SECRET_N__` in a scrubbed copy sent to Gemini while keeping the original C unmodified locally.
   - Emits an Input Contract JSON (`contracts/input_contract.schema.json`) and scalar `harness.c`.
2. **Pass@1 AI Translation (`backend/` → Gemini)**
   - Sends scrubbed C to Gemini with a plain structured JSON translation prompt (`{modern_code, line_map}`) so real C-vs-Python semantic mismatches surface naturally.
3. **Hardened Docker Differential Sandbox (`sandbox/`)**
   - Runs inside a single locked-down Docker container (`--network=none`, `--read-only`, `--cap-drop=ALL`, `--tmpfs /work:rw,exec`).
   - Compiles the real original C + `harness.c` once with `gcc -O0 --coverage`, runs 50+ contract-guided boundary & random inputs against both C and Python 3, and captures real `gcov` branch coverage % and latency.
4. **Bounded 3-Retry Auto-Repair Loop (`backend/`)**
   - On counterexample mismatch: Tries 1–2 apply surgical patches with targeted C-semantics diagnostics; Try 3 performs a fresh-slate rewrite; after 3 failures emits a `Diagnostic Escalation Packet`.
5. **Cryptographic Verification Manifest (`backend/` + `keys/`)**
   - Computes SHA-256 hashes of original C, verified Python 3, test vectors, and `gcov` summary, signs the manifest with Ed25519, and verifies against the pinned `keys/ed25519_pub.pem` (supporting a live 1-byte tamper test in the UI).

---

## Team StrawHats — Strict Folder Ownership

| Teammate | Folder | Responsibility | Branch |
| :--- | :--- | :--- | :--- |
| **Aditya Kumar Gupta** | [`parser/`](parser/README_TASK.md) | `tree-sitter-c` AST splitter, side-effect gate, local secret scrubber, contract & `harness.c` generator | `feat/aditya-parser` |
| **Sneha Kumari Shah** | [`sandbox/`](sandbox/README_TASK.md) | Hardened Docker sandbox (`--network=none`, `--read-only`), `gcc --coverage`, 50+ differential fuzzer, `gcov` parser | `feat/sneha-sandbox` |
| **Nidhi Teresa Paul** | [`backend/`](backend/README_TASK.md) | FastAPI orchestrator, Gemini translation & bounded 3-retry repair loop, Ed25519 manifest signing/verification | `feat/nidhi-backend` |
| **Bhuvanesh D** | [`frontend/`](frontend/README_TASK.md) | 3-Panel Verification Studio (React + Vite + Tailwind + Monaco Diff + Anime.js Live Oracle Console) | `feat/bhuvanesh-frontend` |

---

## Repository Layout

```text
verimodern/
├── README.md
├── CONTRIBUTING.md
├── .gitignore
├── .env.example
├── samples/                 # Legacy C demo modules
├── contracts/               # Locked JSON schemas & frontend mock API payload
├── keys/                    # Ed25519 pinned public key docs (private key gitignored)
├── parser/                  # Owner: Aditya Kumar Gupta
├── sandbox/                 # Owner: Sneha Kumari Shah
├── backend/                 # Owner: Nidhi Teresa Paul
└── frontend/                # Owner: Bhuvanesh D
```

---

## Quickstart

### 1. Configure Environment
```bash
cp .env.example .env
# Add your GEMINI_API_KEY in .env
```

### 2. Build the Hardened Docker Sandbox (`sandbox/`)
```bash
docker build -t verimodern-sandbox:latest ./sandbox
```

### 3. Run the FastAPI Backend (`backend/`)
```bash
cd backend
python -m venv .venv
# Linux/macOS: source .venv/bin/activate | Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

### 4. Run the Verification Studio Frontend (`frontend/`)
```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## Baseline Comparison & Evaluation

Run the reproducible baseline comparison (Naive Single-Pass Translation vs. VeriModern Pipeline vs. Manual Rewrite trade-offs):

```bash
# Offline / estimated telemetry report
python backend/eval_runner.py --mode fixture --out eval_report.json --md eval_report.md

# Or query live via API
curl http://localhost:8000/api/baseline-comparison?mode=fixture
```

In the Studio, click **Baseline** in the header to inspect Pass@1 vs. post-repair parity, latency, estimated tokens/cost, retries, failure reasons, and known limitations.

---

## What This Proves & Where Uncertainty Remains

> [!IMPORTANT]
> Compilation and passing finite differential test inputs (50+) do **NOT** prove universal mathematical equivalence across all possible inputs. Treat translated Python 3 code as a **human-reviewable proposal** (`Accept / Edit / Reject` in the Studio), not a certified drop-in replacement.

- **Verified scope**: Pure scalar C functions (`int`, `long`, `double`, `float`) tested against a compiled `gcc -O0 --coverage` oracle with contract-guided boundary and randomized inputs, plus Ed25519 signature integrity against `keys/ed25519_pub.pem`.
- **Known limitations**:
  - Finite fuzzing cannot exhaustively cover `NaN`, `Inf`, or 32-bit signed integer wraparound (Python ints are arbitrary-precision).
  - Simplified scalar `stdin`/`stdout` harness differs from full production legacy runtime environments.
  - Functions containing file I/O, network, OS exec, or DB calls are quarantined upfront as `MANUAL_STUB_REQUIRED` and are **not** executed or translated.
- **Demo honesty**: Offline/fixture responses are explicitly tagged `is_demo_fixture: true` (`MOCK FIXTURE` badge in the Studio), and fixture token/cost figures are clearly labeled as estimates.

---

## Sample Sources, Licenses & Privacy Guidance

- **Sample modules (`samples/`)**: Authored originally for CODE RED '26 by Team StrawHats (`payroll_tax.c`, `ledger_modulo.c`, `legacy_io_audit.c`) containing synthetic logic and dummy placeholder credentials (`DUMMY_API_KEY` is intentionally fake).
- **Gemini model usage**: Uses `gemini-2.5-flash` (configurable via `GEMINI_MODEL` in `.env`) with bounded exponential backoff on HTTP `429` and transient failures.
- **Privacy warning**: Local secret scrubbing (`parser/`) redacts common credential patterns before calling Gemini, but **do not submit confidential, regulated, or proprietary production source code to free-tier external LLM APIs**. Use an air-gapped / enterprise VPC runner for sensitive codebases.

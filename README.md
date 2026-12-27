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

## 6-Layer Zero-Trust Security Architecture

| Layer | Control | Guarantee |
| :--- | :--- | :--- |
| **1. Pre-AI AST Secret Scrubbing** | Local `tree-sitter-c` scanner & redactor | Sensitive literals and credentials are replaced with `__REDACTED_SECRET_N__` locally before any LLM call; unmodified source never leaves the trust boundary. |
| **2. Transport Isolation** | **TLS 1.3 + Private Service Connect** | All control-plane and model traffic is encrypted in transit over private VPC endpoints with no public internet egress. |
| **3. Model Privacy Boundary** | **Vertex AI Zero Data Retention / Offline Local AI Option** | Customer code is never logged or used for model training; air-gapped teams can swap in an offline local model runtime. |
| **4. Ephemeral Execution Sandbox** | **RAM-only `--network=none` Docker Sandbox** | Compiled C and Python 3 execute in a read-only, capability-dropped container (`--read-only`, `--cap-drop=ALL`, `--tmpfs /work:rw,exec`) destroyed after each run. |
| **5. Encryption at Rest** | **AES-256-GCM / Cloud KMS** | Persisted artifacts, test vectors, and manifests are encrypted at rest with customer-managed keys via Cloud KMS. |
| **6. Cryptographic Attestation** | **Pinned-Key Ed25519 + SHA-256 Proof** | Every verified build binds SHA-256 hashes of source, Python 3, test vectors, and `gcov` output into an Ed25519-signed manifest validated against `keys/ed25519_pub.pem`. |

---

## Business Model — Outcome-Based "Pay Per Verified KLOC"

Customers only pay for legacy code that passes full differential verification (50/50 tests + signed cryptographic proof):

| Tier | Platform Fee | Verified Usage Rate | Target Customer |
| :--- | :--- | :--- | :--- |
| **Free Pilot** | **$0** | Up to **5 KLOC** included | Evaluation & PoC teams |
| **Growth** | **$499 / mo** | **$15 / verified KLOC** | Mid-market engineering orgs |
| **Enterprise / Niveus SI Partner** | **$2,500 / mo** | **$8–$10 / verified KLOC** | Regulated enterprises & systems integrators |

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

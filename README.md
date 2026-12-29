# VeriModern + VeriTwin

Two related modernization demos live in this repository:

| App | What it demonstrates | Main code |
| :--- | :--- | :--- |
| **VeriModern** | C-to-Python modernization with local source analysis, a compiled C oracle, differential tests, bounded repair, and Ed25519 proof manifests. | `backend/`, `parser/`, `sandbox/`, `frontend/` |
| **VeriTwin (ShopTwin)** | Modernizing a legacy Python checkout monolith into modular services, comparing both implementations on the same orders, and demonstrating repair and operational improvements. | `veritwin/backend/`, `veritwin/frontend/` |

These are prototypes and demonstrations, not production certification systems. Each app has its own API and frontend. Both APIs default to port `8000`, so run one at a time unless you configure separate ports and API base URLs.

## VeriModern: C-to-Python verification

### Implemented pipeline

1. **Parse, scrub, and gate C (`parser/`)**
   - `parser/analyzer.py` composes the function extractor, secret scrubber, side-effect scanner, and harness generator.
   - The current function extractor is a lightweight Python implementation; it is not a `tree-sitter-c` parser.
   - Detected credential-like values are replaced in the scrubbed source before an LLM prompt. The original source is retained separately for local execution.
   - Unsupported I/O, network, process, and related calls are flagged as `MANUAL STUB REQUIRED`.
   - A command-line C harness is generated for supported scalar functions.

2. **Translate and repair (`backend/`)**
   - The FastAPI orchestration path uses a plain structured translation prompt for its first Gemini call and targeted C-semantics guidance for repair attempts.
   - Repair is bounded to three attempts; the third attempt is a fresh rewrite. A function that still fails is reported for review rather than represented as verified.
   - `backend/llm.py` contains explicit Gemini translation/repair helpers, transient retry handling, usage extraction, and estimated token-cost helpers. `backend/llm_client.py` contains a smaller companion client.
   - When the main API cannot obtain a Gemini response, it has sample-specific fallback translations for the payroll and ledger demos. This fallback is not a general C translator.

3. **Differential execution (`sandbox/`)**
   - `sandbox/runner.py` delegates to the batch runner; `sandbox/runner_client.py` stages inputs and uses the hardened Docker image when Docker and that image are available.
   - The Docker invocation disables networking, uses a read-only container filesystem, drops capabilities, and provides writable temporary work space for compilation and coverage data.
   - If the image is unavailable, the runner has a local subprocess fallback. A local fallback is not equivalent to running inside the hardened container.
   - The runner supports batches from 50 to 5,000 cases, compiles C, compares C and Python outputs, and reports counterexamples, timing, and coverage information. The current API orchestration requests 1,000 cases.

4. **Sign verification artifacts (`backend/signing.py`, `backend/keygen.py`)**
   - SHA-256 hashes bind source, verified Python, test vectors, and coverage summary into the manifest.
   - Ed25519 signatures use the local private key; verification uses the pinned `keys/ed25519_pub.pem`.
   - The private key belongs in `keys/ed25519_priv.pem` and is gitignored. Never commit or share it.

### Registered VeriModern API

The routes currently registered by `backend/main.py` are:

| Method and route | Purpose |
| :--- | :--- |
| `GET /health`, `GET /api/health` | Health and configured model name. |
| `GET /api/samples` | Return the available C sample sources. |
| `POST /api/analyze` | Analyze a sample or supplied C source; supports the explicitly labeled regression-fixture toggle. Live mode runs the parser, translation, sandbox, repair, and signing path. |
| `POST /api/modernize` | Compatibility-shaped modernization response for a named sample or submitted C source. |
| `POST /api/custom-run` | Custom-run route accepting module, function, source, Python, and scalar inputs. See the integration notes below before relying on it as a single-input oracle. |
| `POST /api/optimize` | Optimize only a function recorded as verified in the current backend process, then re-run differential tests. |
| `POST /api/verify-manifest` | Verify a manifest or detached payload/signature against the pinned public key. |

`/api/optimize` keeps verified-function state in memory, so it must be called in the same running backend process after verification. Fixture responses are demonstration data and must not be confused with fresh live test results.

### Additional VeriModern code

- `backend/eval_runner.py` renders fixture-estimate or live-mode baseline comparison reports from the sample set.
- `backend/mutation_test.py` defines 20 semantic mutants and invokes the differential runner to measure whether they are detected.
- `backend/repo_ingest.py` and `backend/repo_importer.py` contain repository/archive parsing and dependency-planning helpers.
- `backend/reports.py` builds change-and-trust reports, regression-pack source, money-impact comparisons, and audit ZIP contents.
- The React UI includes user/developer views, Monaco source comparison, verification graph/security views, baseline panels, and command controls.

The helper modules above are not all exposed through routes in the current `backend/main.py`. In particular, repository ingestion, report export, and baseline endpoints called by some frontend helpers still need API integration before they can be described as end-to-end features.

## VeriTwin: ShopTwin checkout modernization

VeriTwin compares the deliberately tangled `veritwin/backend/legacy_engine/calculate_checkout.py` implementation with a modular `modern_engine/` implementation. Both receive the same checkout payload; field-level differences are tied to business-rule IDs and can be classified as strict matches, intentional deltas, or mismatches.

### Implemented areas

- **Checkout parity:** `diff_harness.py` runs the legacy and modern engines on the same payload and compares status, subtotal, discounts, tax, shipping, payable total, and COD eligibility.
- **Boundary/adversarial suite:** 55 deterministic golden-master and fuzz-style cases cover coupon stacking, expiry, tax and shipping thresholds, COD, invalid cart inputs, serviceable pincodes, and SuperCoins.
- **Business-rule workflow:** Gemini-backed rule extraction and source-to-service line mappings have deterministic `demo_cache.json` fallbacks. Rules can be reviewed and approved in the UI.
- **Repair demonstration:** `gemini_pipeline.py` can restore the seeded `HDFC10` base-calculation bug, request a Gemini patch when configured, apply a deterministic fallback patch, hot-reload the coupon service, and rerun the 55-case harness.
- **Modern service modules:** exact `Decimal` price calculations; coupon and bank discounts; tiered GST; shipping and COD policy; and parameterized SQLite order persistence using a reused WAL-mode connection.
- **Day-2 plugins:** optional fraud-risk scoring, customer PII masking, and background invoice dispatch. Invoice dispatch is an in-process demo log, not an external payment or webhook service.
- **Observability:** live complexity/maintainability and AST security metrics, parity summaries, graph data, and a configurable load test (20–5,000 requests; default 1,000).
- **Upload modernization:** upload a source file, source text, or ZIP for secret scanning, static security findings, complexity/quality metrics, deterministic or Gemini-assisted refactoring, syntax validation, and SHA-256 output integrity. The upload route benchmarks Python inputs; C inputs are reported as static-AST-only rather than C-oracle-verified.
- **Frontend:** user workflow, ShopTwin storefront, developer upload view, rule review, diff graph, metrics, engine trust view, benchmark strip, audit export, and modernization assistant components.

### Registered VeriTwin API

The app entry point is `veritwin/backend/main.py`. Its current routes include:

| Method and route | Purpose |
| :--- | :--- |
| `GET /health` | Service health. |
| `POST /api/demo/reset-bug` | Restore the seeded coupon mismatch and return a fresh parity/graph summary. |
| `POST /api/upload-modernize` | Accept uploaded file, text, or ZIP and return scanning, modernization, and quality results. |
| `GET /api/plugins`, `POST /api/plugins` | Read or change Day-2 plugin switches. |
| `POST /api/checkout/dual-run` | Run both checkout engines on a live cart and return field diffs and current harness parity. |
| `POST /api/harness/run` | Run the full 55-case suite. |
| `POST /api/benchmark/load-test` | Measure legacy/modern throughput and latency. |
| `GET /api/metrics` | Return static metrics, parity, rule coverage, plugin state, and approved deltas. |
| `POST /api/pipeline/extract-rules` | Extract rules from Gemini when requested and available, otherwise use the demo cache. |
| `POST /api/pipeline/approve-rules` | Save rule review status and edits in process memory. |
| `POST /api/pipeline/translate` | Return line mappings from Gemini when requested and available, otherwise use the demo cache. |
| `POST /api/pipeline/repair` | Patch and hot-reload the coupon service, then rerun parity tests. |
| `POST /api/audit/approve-delta` | Mark/unmark a test result as human-approved in process memory. |
| `GET /api/graph` | Return rule-linked legacy/modern/plugin graph nodes and edges. |

The exact request and response schemas are in `veritwin/backend/schemas.py`.

## Setup and run

### VeriModern

From the repository root:

```bash
cp .env.example .env
# Add GEMINI_API_KEY to .env for live Gemini calls; do not commit .env.
python3 -m venv .venv
source .venv/bin/activate       # Windows: .venv\Scripts\activate
pip install -r backend/requirements.txt
docker build -t verimodern-sandbox:latest ./sandbox
uvicorn backend.main:app --reload --port 8000
```

Open `http://localhost:8000/docs`. Start the VeriModern frontend separately:

```bash
cd frontend
npm install
npm run dev
```

The frontend is configured for port `5174`; its API base can be set in `frontend/.env` using `VITE_API_BASE_URL=http://localhost:8000`.

Useful local checks:

```bash
python parser/test_parser.py
python sandbox/test_sandbox.py
python backend/eval_runner.py --mode fixture
```

`python sandbox/test_sandbox.py` runs real compilation and differential cases and may use Docker or the runner's local fallback.

### VeriTwin

VeriTwin also defaults to API port `8000`; stop the VeriModern backend before starting it:

```bash
cd veritwin/backend
cp .env.example .env       # Optional: set GEMINI_API_KEY for live Gemini calls.
python3 -m venv .venv
source .venv/bin/activate  # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

In another terminal:

```bash
cd veritwin/frontend
npm install
npm run dev
```

The VeriTwin frontend uses `http://localhost:8000` and Vite serves it on port `5173`. Run backend checks with:

```bash
cd veritwin/backend
python -m pytest tests/test_veritwin.py -v
```

Set `OFFLINE_DEMO_MODE=true` in the VeriTwin backend environment to use deterministic cached rule/mapping data and disable live Gemini requests.

## Security boundaries and known limitations

- Local secret scrubbing reduces accidental credential disclosure, but it is pattern-based and is not a guarantee that every secret is found.
- The Docker runner provides isolation only when Docker and the expected image are available. The local fallback is for development/testing and is not an isolated execution boundary.
- Finite differential tests provide evidence for tested inputs, not proof of universal equivalence. C integer overflow, undefined behavior, floating-point exceptional values, and runtime/environment differences need explicit review.
- VeriTwin's static scanners and AST metrics are demo controls, not a complete security audit. Uploaded code must be treated as untrusted.
- TLS/private service networking, Vertex AI zero-data-retention, Cloud KMS, and AES-GCM artifact encryption are not implemented as part of these local applications; they remain deployment/enterprise work.
- The backend APIs and frontend helpers have some route-name/coverage gaps. Check the registered route tables above and run integration tests before relying on a UI control as a live backend feature.

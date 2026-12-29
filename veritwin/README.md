# VeriTwin — ShopTwin Modernization Workbench

VeriTwin is the Python checkout modernization demo included in the VeriModern repository. It compares a deliberately tangled legacy checkout engine with a modular ShopModern implementation, runs both on identical order payloads, and exposes business-rule, parity, repair, metrics, plugin, and upload workflows.

> VeriTwin is a local demonstration and review tool. Finite test parity and static scans are evidence for tested scenarios, not a production correctness or security certification.

## What is implemented

### Dual checkout engines

- **Legacy:** `backend/legacy_engine/calculate_checkout.py` is a procedural checkout monolith. It includes intentionally preserved demonstration quirks around raw float arithmetic, coupon expiry boundaries, a dead promotional branch, broad exception handling, and synchronous SQLite persistence.
- **Modern:** `backend/modern_engine/runner.py` coordinates services for exact-decimal subtotal and SuperCoins math, coupon stacking, GST slabs, shipping/COD rules, and order persistence.
- Both engines receive the same Pydantic checkout payload. `diff_harness.py` compares their output fields and records `strict_match`, `intentional_delta`, or `mismatch`, including input, outputs, field differences, and timing.
- The modern order repository uses a reused SQLite connection, WAL mode, parameterized SQL, and a lock around writes. The legacy engine retains its older persistence behavior for comparison.

### Differential verification and repair

- `generate_adversarial_suite()` produces 55 deterministic checkout cases covering empty carts, price/tax/shipping/COD boundaries, coupon combinations and expiry, pincode cases, SuperCoins, and seeded random combinations.
- `/api/harness/run` returns the case results and aggregate parity. `/api/checkout/dual-run` also runs a real cart through both engines.
- The `BANK_OFFER_03` demonstration bug applies `HDFC10` to the wrong subtotal. `/api/demo/reset-bug` restores that known mismatch.
- The repair flow passes the failing payload and field diffs to Gemini when configured; otherwise it applies the deterministic surgical patch. It hot-reloads the coupon module and reruns the suite.
- A parity graph maps business rules to legacy and modern source lines and indicates mismatch, intentional-delta, or matching states.

### Rule extraction, review, and translation

`gemini_pipeline.py` implements:

- Structured Gemini rule extraction from numbered legacy source, with `demo_cache.json` fallback.
- Legacy-to-modern line mappings, using the demo cache when live Gemini is unavailable.
- Rule approval/editing through the API. Rule state is held in memory for the running process.
- Coupon bug reset and repair with a logged patch source and hot reload.

Live rule extraction/mapping is optional. `OFFLINE_DEMO_MODE=true` disables Gemini use and keeps the deterministic demo path.

### Modern services and Day-2 plugins

| Module | Responsibility |
| :--- | :--- |
| `services/pricing.py` | Decimal subtotal quantization and 5% SuperCoins cap. |
| `services/coupons.py` | BBD20 and HDFC10 discount calculations and caps. |
| `services/tax.py` | Item-based 5%, 12%, and 18% GST slabs. |
| `services/shipping.py` | Free-shipping threshold and serviceable-pincode/COD policy. |
| `services/order_repo.py` | SQLite WAL order persistence with parameterized statements. |
| `plugins/fraud_scorer.py` | Rule-based order risk score and signals. |
| `plugins/pii_redactor.py` | Mask phone/email and redact address in plugin metadata. |
| `plugins/async_invoice.py` | Queue invoice dispatch as a FastAPI background task and retain a bounded in-process dispatch log; it does not call an external webhook. |

Plugin behavior is toggled through `GET` and `POST /api/plugins`.

### Upload modernization and engineering metrics

`POST /api/upload-modernize` accepts uploaded source, form text, or ZIP input. The current implementation:

- Accepts `.py`, `.c`, `.h`, `.txt`, and `.zip` inputs; a single uploaded archive is limited to 5 MB, and extracted text files are individually limited to 250 KB.
- Scans common API key/credential patterns locally and reports security findings, including SQL-injection patterns and bare `except` blocks.
- Measures source and generated Python LOC, cyclomatic complexity, and maintainability index using Radon when available, with an AST-based fallback.
- Uses Gemini for refactoring when configured, otherwise uses deterministic refactoring helpers.
- Checks generated Python syntax and computes a SHA-256 digest over modernization output metadata.
- Runs a 100-case local differential benchmark for Python uploads. C uploads are currently reported as `static_ast_only`; they are not compiled and differentially verified by this route.

`GET /api/metrics` returns live static metrics, parity, mismatch/intentional-delta counts, rule coverage, approved deltas, and plugin state. `POST /api/benchmark/load-test` measures legacy and modern throughput/latency for 20–5,000 requests (default 1,000).

## API routes

The FastAPI entry point is `backend/main.py`.

| Method and route | Description |
| :--- | :--- |
| `GET /health` | Return service health. |
| `POST /api/demo/reset-bug` | Restore the seeded coupon mismatch, rerun the harness, and return a graph. |
| `POST /api/upload-modernize` | Modernize uploaded file/text/ZIP; return scrubber findings, code, quality metrics, benchmark fields, and source hash. |
| `GET /api/plugins`, `POST /api/plugins` | Read or update plugin configuration. |
| `POST /api/checkout/dual-run` | Compare both engines for a checkout payload and return parity summary. |
| `POST /api/harness/run` | Run the 55-case differential suite. |
| `POST /api/benchmark/load-test` | Run a configurable performance test. |
| `GET /api/metrics` | Return static metrics, parity, rule coverage, and current runtime state. |
| `POST /api/pipeline/extract-rules` | Extract business rules; `?live=true` requests Gemini, otherwise cached demo rules are used. |
| `POST /api/pipeline/approve-rules` | Update rule text/status in process memory. |
| `POST /api/pipeline/translate` | Return source mappings; `?live=true` requests Gemini, otherwise cached mappings are used. |
| `POST /api/pipeline/repair` | Repair the coupon service and rerun the differential suite. |
| `POST /api/audit/approve-delta` | Approve or unapprove a test result in process memory. |
| `GET /api/graph` | Build the legacy/modern/plugin dependency and parity graph. |

Request/response contracts are defined in `backend/schemas.py`. Interactive API documentation is available at `http://localhost:8000/docs`.

## Run locally

From this directory:

```bash
cd backend
cp .env.example .env
# Optionally set GEMINI_API_KEY in backend/.env.
python3 -m venv .venv
source .venv/bin/activate       # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. The frontend API client currently targets `http://localhost:8000`.

Environment variables in `backend/.env`:

| Variable | Meaning |
| :--- | :--- |
| `GEMINI_API_KEY` | Optional key for live Gemini extraction, translation, repair, and upload modernization. |
| `GEMINI_PRIMARY_MODEL` | Preferred structured-output model; defaults to `gemini-2.5-pro`. |
| `GEMINI_FALLBACK_MODEL` | Fallback model; defaults to `gemini-2.5-flash`. |
| `OFFLINE_DEMO_MODE` | Set to `true` to disable live Gemini and use the cached/deterministic demo behavior. |

## Verify

```bash
cd backend
python -m pytest tests/test_veritwin.py -v
```

The suite checks live static metrics, that the seeded HDFC10 mismatch is detected and repaired to 100% parity, load-test output, and idempotent bug reset behavior. These tests exercise local engines and do not require Gemini.

## Frontend workspaces

The React/TypeScript frontend includes:

- Landing/workspace selection and user/developer modes.
- ShopTwin storefront with coupon, payment, and order interactions.
- Upload modernization workflow and developer findings view.
- Rule review, legacy-to-modern diff graph, engine trust and metrics dashboards.
- Judge benchmark strip, VeriModern copilot panel, and audit export modal.

The frontend is built with Vite, React, TypeScript, React Flow, and Recharts. See `frontend/package.json` for scripts and dependencies.

## Demo and production boundaries

- `reset-bug` intentionally rewrites the demo coupon service to a seeded buggy version. The repair operation changes that service file at runtime and hot-reloads it; use this only in a local demo checkout.
- Rules, plugin config, approved deltas, and invoice logs are in process memory. They reset when the server restarts.
- The order databases are local SQLite files. No external payment provider or invoice webhook is integrated.
- Gemini calls are optional and may fall back to cached or deterministic behavior. UI demo output should be identified as such.
- Upload scanning is pattern-based. Treat uploaded code as untrusted and do not use these metrics as a substitute for a full security review.
- Modernization tests and parity measurements cover finite scenarios and do not prove equivalence for every input or deployment environment.

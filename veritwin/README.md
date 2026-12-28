# VeriTwin (ShopTwin Edition) — Dual-Execution Legacy Modernization Workbench

**Niveus Solutions PS 01: Verified AI Modernization of Legacy Code**

VeriTwin proves **cutover safety (100% behavioral parity)** and **Day-2 modernization payoff** live on **ShopTwin**, a Flipkart-inspired checkout engine running a messy legacy monolith (`backend/legacy_engine/calculate_checkout.py`) side-by-side with clean modular Python services (`backend/modern_engine/`).

---

## Quick Start

### 1. Start the Backend (Terminal 1)
```powershell
cd veritwin\backend
pip install -r requirements.txt
python -m uvicorn main:app --reload --port 8000
```

### 2. Start the Frontend (Terminal 2)
```powershell
cd veritwin\frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

### 3. Run Automated Backend Verification
```powershell
cd veritwin\backend
python -m pytest tests/test_veritwin.py -v
```

---

## Environment Variables (`veritwin/.env`)
- `GEMINI_API_KEY`: Optional live Google Gemini API key.
- `GEMINI_PRIMARY_MODEL=gemini-2.5-pro`
- `GEMINI_FALLBACK_MODEL=gemini-2.5-flash`
- `OFFLINE_DEMO_MODE=false` (set `true` to use `demo_cache.json` deterministically without network calls).

---

## 3-Minute Demo Runbook
1. **01. Live Storefront:** Leave `BBD20` + `HDFC10` selected and click **Place Order (Dual Run Active)**. Observe the live waterfall mismatch on `Stacked Bank Offer (HDFC10)` (`Δ ₹160.00`).
2. **02. RuleGuard:** Review extracted business rules, line ranges (`calculate_checkout.py`), and dead-code flagging (`DEAD_PROMO_2019`).
3. **03. Diff Graph:** Click the crimson `BANK_OFFER_03` node → click **Generate Verified Fix with Gemini** → watch the live hot-reload repair run all 55 adversarial tests and flip the node & Parity Pill to **100% PARITY · 0.00 DRIFT**.
4. **04. Metrics & Plugins:** Click **Run 1,000-Order Stress Test** to measure real speedup & throughput, toggle the 3 Day-2 plugins, approve intentional deltas, and download the **Audit Certificate** (JSON / Markdown).

# VeriModern — CODERED '26 Round 2 Presentation & Live Demo Script

> **Track 1: Niveus Solutions PS 01 — Verified AI Modernization of Legacy Code**  
> **Team StrawHats (BMSIT&M Bengaluru)**  
> **Planned Runtime:** **9:00** (safe buffer inside the **7–10 minute** limit)  
> **Recording Format:** Single continuous, uncut Google Meet recording (all 4 cameras ON, screen share switches smoothly from Round 2 PPT → Live Running Browser Studio).

---

## Pre-Recording Checklist (Before Hitting Record)

- [ ] Terminal 1 running: `python -m uvicorn backend.main:app --reload --port 8000`
- [ ] Terminal 2 running: `cd frontend` → `npm.cmd run dev`
- [ ] Browser tab pre-opened at `http://localhost:5173` on the **Warm Analog Lab Landing Page**
- [ ] `GET /health` confirmed: `gemini_configured: true`, `model: gemini-2.5-flash`
- [ ] All 4 teammates joined on Google Meet with cameras ON, mics tested, and Round 2 PPT open in slideshow mode
- [ ] **Honest Fallback Rule:** Keep **Replay** unchecked for live Gemini translation. If the API hits a transient 429 or Wi-Fi stalls during the recording, briefly explain the bounded retry/backoff and flip **Replay** ON to keep the single continuous recording moving honestly without pretending a cached run is a live call.

---

## Speaker Roster & Time Split

| Speaker | Ownership | Total Speaking Time |
| :--- | :--- | :---: |
| **Aditya Kumar Gupta** | Opening, Problem, AST Parser / Secret Scrubber / Security Gate (`parser/`) | ~2:15 |
| **Sneha Kumari Shah** | Differential Sandbox, `gcov`, C-Semantics Runtime, Mutation & Benchmark Results (`sandbox/`, `benchmarks/`) | ~2:20 |
| **Nidhi Teresa Paul** | FastAPI Orchestrator, Gemini Translation & Bounded 3-Retry Repair, Ed25519 Signing (`backend/`) | ~2:15 |
| **Bhuvanesh D** | Warm Analog Lab Studio UI, Live Prototype Demo & Roadmap (`frontend/`) | ~2:10 |

---

# PART 1 — PPT Explanation (`0:00 – 6:10`)

## Beat 1: Opening & Team Introductions (`0:00 – 0:45`)
`[SHOW SLIDE 1 — Title Slide: VeriModern | Team StrawHats]`

**Aditya (0:00):**  
"Hello judges, we are **Team StrawHats** from BMSIT&M Bengaluru presenting **VeriModern** for Niveus Solutions PS 01 — *Verified AI Modernization of Legacy Code*. Our core rule is simple: **VeriModern never lets AI grade its own homework.** I'm **Aditya Kumar Gupta**, and I own the `tree-sitter-c` AST parser, side-effect security gate, and local secret scrubber."

**Sneha (0:15):**  
"I'm **Sneha Kumari Shah**, and I built the differential verification sandbox, C-semantics runtime helpers, coverage loop, and our mutation and benchmark suites."

**Nidhi (0:25):**  
"I'm **Nidhi Teresa Paul**, and I built the FastAPI orchestrator, Gemini translation and bounded 3-retry repair loop, HTTP 429 backoff handling, and Ed25519 manifest signing."

**Bhuvanesh (0:35):**  
"I'm **Bhuvanesh D**, and I designed the Warm Analog Lab Verification Studio, the Mochi reactive oracle companion, the human review workflow, and the benchmark drawer. Let's jump right into the problem."

---

## Beat 2: Problem Statement & Understanding of PS 01 (`0:45 – 1:40`)
`[SHOW SLIDE 2 — Why Naive AI Translation Fails Silently]`

**Aditya (0:45):**  
"When teams ask an LLM to translate legacy C into Python 3, the output almost always *looks* clean and passes a syntax check. The real danger is **silent semantic drift** — bugs that don't throw errors during compilation, but produce the wrong number on edge cases in production.

We see this in three classic traps:
1. **Rounding semantics**: C's `floor(x + 0.5)` rounds half away from zero, while Python's `round()` uses banker's rounding. On `gross_salary = 100005.0`, that's a silent off-by-one rupee error (`2501` in C vs `2500` in Python).
2. **Division and modulo on negative integers**: C truncates toward zero — `-7 / 3` is `-2` and `-7 % 3` is `-1`. Python's floor division gives `-3` and positive modulo gives `2`.
3. **Fixed-width integer overflow and side effects**: C wraps 32-bit unsigned arithmetic; Python ints grow unbounded. And naive LLMs will happily hallucinate unsafe file or socket wrappers instead of flagging side effects upfront."

---

## Beat 3: Proposed Solution & End-to-End Architecture (`1:40 – 3:05`)
`[SHOW SLIDE 3 — VeriModern 5-Step Architecture Diagram]`

**Aditya (1:40):**  
"Our architecture enforces verification **outside** the LLM in five stages.

First, in `parser/c_analyzer.py`, `tree-sitter-c` parses the C file into exact line-ranged functions. Our upfront **AST security gate** scans call expressions for unsafe network, OS, and DB calls — like `socket`, `system`, `exec`, and `EXEC SQL` — and flags those functions immediately as **`MANUAL_STUB_REQUIRED`** before any LLM call happens. In parallel, our **local secret scrubber** replaces credential patterns like `#define DUMMY_API_KEY` with `__REDACTED_SECRET_1__` in a separate copy sent to Gemini, while keeping the original unmodified C locally for compilation. It also extracts an input contract (`contracts/input_contract.schema.json`) and generates a scalar `harness.c`."

**Nidhi (2:25):**  
"Second, `backend/llm.py` makes **Gemini Call #1** using a plain, structured JSON prompt returning `{modern_code, line_map}`. Notice we intentionally do **not** front-load C-quirk hints in Call #1, so natural Pass@1 bugs surface honestly.

If the sandbox catches a counterexample, our **bounded 3-retry repair loop** fires **Call #2**: attempts 1 and 2 apply surgical patches using the exact failing input and C-vs-Python outputs, attempt 3 does a fresh-slate rewrite, and if all 3 fail we emit a structured **`NEEDS_REVIEW` Diagnostic Escalation Packet**. Everything also runs with bounded exponential backoff on HTTP 429 and transient errors.

Finally, `backend/signing.py` hashes the C source, Python code, test vectors, and coverage summary with SHA-256 and signs the manifest using **Ed25519** pinned to `keys/ed25519_pub.pem`."

---

## Beat 4: Sandbox, C-Semantics Model & File I/O Shim (`3:05 – 4:10`)
`[SHOW SLIDE 4 — Differential Oracle, Sanitizers & Virtual I/O Shim]`

**Sneha (3:05):**  
"Inside `sandbox/`, we never let the LLM decide if its own code is correct.
- `verify_batch.py` copies the unmodified C source and generated `harness.c` into an isolated working directory, compiles once with `gcc -O0 --coverage -lm`, and executes **50+ deterministic, contract-guided boundary and random inputs** side-by-side against the Python candidate.
- We built `sandbox/runner_client.py` to run inside a hardened Docker container (`--network=none`, `--read-only`, `--cap-drop=ALL`, memory/CPU/PID limits) with a clean local fallback when Docker isn't installed — which is actually running live on this Windows laptop using our WinLibs `-specs` workaround.
- We also added `sandbox/c_runtime_helpers.py` providing explicit fixed-width wrappers (`int8`–`uint64`), truncating `c_div`/`c_mod`, and half-away-from-zero `c_round`, plus `sandbox/io_shim.py` to separate strictly blocked unsafe calls (`socket`, `system`, `EXEC SQL`) from deterministic local file I/O that can be replayed against isolated temp files."

---

## Beat 5: Measured Testing, Mutation Kill Rate & Benchmark Results (`4:10 – 5:25`)
`[SHOW SLIDE 5 — Measured Verification Results]`

**Sneha (4:10):**  
"To prove our oracle actually catches bugs instead of passing everything, we ran two real benchmarks live against compiled `gcc` binaries — and these are measured outputs saved right in `benchmarks/`:

1. **20-Mutant Oracle Benchmark (`backend/mutation_test.py`)**: We injected 20 realistic semantic bugs across `payroll_tax.c` and `ledger_modulo.c` — banker's `round()`, flipped `<` vs `<=` slab boundaries, wrong tax rates, Python `//` and `%`, swapped operands, and dropped zero-bucket guards.
   - **Compile-Only / Syntax Baseline caught: `0 / 20` (0.0%)**
   - **VeriModern Differential Oracle killed: `18 / 20` (90.0%)** in 25.8 seconds.
2. **16-Function Live C Corpus (`benchmarks/run_benchmark.py`)**: Covering tax slabs, negative modulo/division, rounding, bit-count, power-of-two, `int32` wraparound, clamping, GCD, Fibonacci, Collatz, leap year, and hash folding:
   - **Naive Pass@1: `10 / 16` (62.5%)**
   - **VeriModern Post-Repair: `16 / 16` (100.0%)** — **6 real semantic bugs caught and fixed** in 42.1 seconds.
3. **Automated Backend E2E Suite (`backend/tests/test_e2e_verimodern.py`)**: **`7 / 7` passed** in 2.2 seconds, covering health, secret scrubbing (`sk_live_verimodern_secret_9912`), mismatch/repair, I/O gating, custom input, Ed25519 valid/tamper rejection, and multi-file repo `.zip` ingestion."

---

## Beat 6: Honest Boundaries, Review Workflow & Roadmap (`5:25 – 6:10`)
`[SHOW SLIDE 6 — Honest Boundaries, Human Review & Roadmap]`

**Bhuvanesh (5:25):**  
"We are also upfront about **what VeriModern proves and where uncertainty remains**:
- Compilation and passing 50+ finite tests do **not** prove universal mathematical equivalence across all possible inputs — so every translated function enters a **Human Review Gate (`Accept / Edit / Reject`)** and is treated as a reviewable proposal.
- Our **Ed25519 signature** proves *integrity* of the exact code, inputs, and test log since verification — not universal correctness. Correctness evidence comes from differential coverage, sanitizer checks, and our **18/20 mutation kill rate**.

**Next on our roadmap**: expanding multi-file repo synthesis beyond scalar signatures to structs/pointers, running full UBSan/ASan sanitizer binaries inside the Linux Docker CI runner, and plugging `verimodern verify` directly into GitHub Actions PR gates. Now let's switch directly to our live running application."

---

# PART 2 — Live Prototype Demonstration (`6:10 – 9:00`)

`[SWITCH TO LIVE BROWSER STUDIO — http://localhost:5173]`

## Demo Beat 1: Warm Analog Lab Landing Page (`6:10 – 6:35`)
`[ACTION: Scroll briefly through Landing Page hero + Mochi brass balance scale monitor]`

**Bhuvanesh (6:10):**  
"Here is the live **VeriModern Analog Lab** running locally on Vite and FastAPI. Notice the brass balance-scale monitor with Mochi weighing legacy C against Python 3, the quick-jump sample pills, and our measured headline metrics (`18/20` mutation kill rate, `16/16` corpus post-repair). Let's click **payroll_tax.c** to launch straight into the Studio."

`[CLICK: payroll_tax.c pill -> enters 3-Panel Studio]`

---

## Demo Beat 2: Secret Scrubbing, Line Mapping & Differential Match (`6:35 – 7:20`)
`[ACTION: Point to amber Secret Scrubbed banner, click a Python line to highlight mapped C lines, point to Counterexample card]`

**Aditya (6:35):**  
"First, look at the amber banner at the top: `DUMMY_API_KEY` was scrubbed locally to `__REDACTED_SECRET_1__` before anything touched Gemini, while the unmodified C stays local for `gcc`. Clicking any line in the Python pane highlights the mapped legacy C lines on the left."

`[ACTION: Scroll right inspector to Judge Custom Input with gross_salary=100005, regime_code=1]`  
`[CLICK: Run C vs Python]`

**Sneha (6:55):**  
"And here is our **Judge Custom Input** running live against the real compiled `gcc` binary on `gross_salary = 100005, regime_code = 1` — the exact case where Python's banker's rounding fails. Live output returns **C: `2501.000000`**, **Python: `2501.0`**, green **`MATCH`**."

---

## Demo Beat 3: Human Review Gate & Ed25519 Proof + 1-Byte Tamper Test (`7:20 – 8:05`)
`[ACTION: Point to Human Review Gate card below editors -> click Accept]`

**Nidhi (7:20):**  
"Every function starts in `PENDING REVIEW`. A reviewer can inspect the counterexample, **Edit** the Python code, **Reject**, or **Accept** it."

`[ACTION: In right panel under Ed25519 Verification Proof, click Verify Proof]`  
`[PAUSE 2s so green message is visible]`  
`[CLICK: 1-Byte Tamper]`

**Nidhi (7:35):**  
"Under **Ed25519 Verification Proof**, clicking **Verify Proof** checks the canonical manifest against the pinned public key `keys/ed25519_pub.pem` — green valid signature. Now if I click **1-Byte Tamper**, altering `gcov_c_branch_coverage_pct` by just `0.1`, verification immediately turns red: **`TAMPER DETECTED`**. And clicking **Export Dossier (.md)** downloads the full reviewable artifact bundle."

---

## Demo Beat 4: `ledger_modulo.c`, `legacy_io_audit.c` I/O Gate & Benchmarks Drawer (`8:05 – 8:50`)
`[CLICK: ledger_modulo.c in left sidebar]`  
`[ACTION: Show counterexample (-7, 3) -> C=-70, Py(P1)=-98, Py(Fixed)=-70]`

**Bhuvanesh (8:05):**  
"Quickly switching to **`ledger_modulo.c`**, you can see how `(-7, 3)` catches Python's `//` and `%` mismatch (`-98` vs C's `-70`) and repairs it cleanly."

`[CLICK: legacy_io_audit.c in left sidebar]`

**Bhuvanesh (8:20):**  
"Now look at **`legacy_io_audit.c`**: Mochi switches to **`MANUAL STUB`**, the AST security gate quarantines `fopen`, `fclose`, and `socket` with **`0/0` tests** and **no Ed25519 manifest** — because we refuse to fake verification on side-effecting I/O."

`[CLICK: Benchmarks button in top header -> show Mutation Kill Rate (18/20 vs 0/20) and 16-Fn Corpus tab]`

**Sneha (8:35):**  
"And finally, opening the **Benchmarks** drawer shows our live measured **18/20 (90.0%) Mutation Kill Rate** versus **0/20** compile-only, plus the full **16-Function Corpus** moving from **10/16 Pass@1** to **16/16 Post-Repair**."

---

## Beat 5: Closing (`8:50 – 9:00`)
**Aditya (8:50):**  
"That's **VeriModern** — scrubbing secrets locally, gating unsafe I/O, verifying AI translations against real compiled C, catching 18 of 20 injected mutants, and keeping humans in control with tamper-evident proofs. Thank you, judges!"

`[STOP RECORDING]`

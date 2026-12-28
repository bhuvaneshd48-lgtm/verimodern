# Sandbox Module — Hardened Docker Sandbox & Differential Fuzzer

**Owner:** Aditya Kumar Gupta  
**Branch:** `feat/aditya-sandbox`  
**Strict Scope:** Only modify files inside `sandbox/` (never edit `parser/`, `backend/`, or `frontend/`).

---

## Mission

Build the zero-trust execution oracle in `sandbox/` so legacy C and AI-generated Python 3 are compiled, executed, and differentially compared inside a single hardened Docker container with zero network access.

---

## Required Deliverables

1. **`sandbox/Dockerfile`**
   - Minimal `python:3.11-slim` image with `gcc` (`gcov`) installed and non-root user `sandboxuser` (`UID 1000`, `GID 1000`).
   - Copies `/runner/verify_batch.py`.
   - Remember: `/input` is mounted `:ro`, so all compilation and `.gcno`/`.gcda` generation MUST occur inside `/work` (`tmpfs`).

2. **`sandbox/verify_batch.py`**
   - Reads the job bundle from `/input` (original `.c` source, `harness.c`, candidate `modern.py`, and `contract.json` matching [`contracts/input_contract.schema.json`](../contracts/input_contract.schema.json)).
   - Copies C files from `/input` to writable `/work` and compiles **once** with `gcc -O0 --coverage ... -lm`.
   - Generates **50+ contract-guided test vectors** combining:
     - Boundary hints from `contract.json` (`val - 1`, `val`, `val + 1`, `val +/- 0.01`, `0`, negative edge cases)
     - Parameter min/max extremes
     - Deterministic seeded pseudo-random cases to reach `>= 50` total vectors.
   - Runs **both** the compiled C binary and the Python 3 function on all 50+ inputs (or supports a single custom input mode for `POST /api/custom-run`).
   - Compares outputs:
     - Exact string/integer match for `int` / `long` / strings.
     - `math.isclose(c_val, py_val, rel_tol=1e-6, abs_tol=1e-6)` for `double`.
   - Runs `gcov -b` inside `/work` on the original `.c` file and parses real C **branch coverage %**.
   - Emits a single structured JSON payload to `stdout` containing `pass_count`, `total_tests`, `gcov_pct`, `gcov_summary`, `test_vectors`, `latency_ms`, and the exact first failing `counterexample` (if any).

3. **`sandbox/runner_client.py`**
   - Host-side Python wrapper imported by `backend/main.py`.
   - Stages job files into a temporary host directory (`chmod a+r`) and executes ONE locked-down Docker call:
     ```bash
     docker run --rm --network=none --read-only --cap-drop=ALL \
       --security-opt=no-new-privileges \
       --tmpfs /work:rw,exec,nosuid,size=64m \
       --memory=256m --cpus=1.0 --pids-limit=64 \
       --user 1000:1000 \
       -v <job_dir>:/input:ro \
       verimodern-sandbox:latest \
       python3 /runner/verify_batch.py
     ```
   - Parses JSON output from `stdout`, captures wall-clock latency in ms, and cleans up `<job_dir>`.

---

## Verification Checklist Before Opening PR

- [ ] `docker build -t verimodern-sandbox:latest ./sandbox` succeeds cleanly.
- [ ] Locked-down `docker run` executes with `--network=none --read-only --cap-drop=ALL` without permission errors on `.gcno`/`.gcda`.
- [ ] Naive Python `round()` vs `samples/payroll_tax.c` fails with counterexample around `gross_salary=100005.0, regime_code=1`.
- [ ] Naive Python `//` and `%` vs `samples/ledger_modulo.c` fails on negative inputs like `delta_amount=-7, num_buckets=3`.
- [ ] Real `gcov` branch coverage % is non-zero and accurately parsed.

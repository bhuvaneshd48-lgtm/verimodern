import type { MockApiResponse } from '../types/verimodern';

/**
 * Bundled exact copy of contracts/mock_api_response.json so the Verification Studio
 * runs 100% interactively in LOCAL DEMO MODE with zero external dependencies.
 */
export const MOCK_API_RESPONSE: MockApiResponse = {
  schema_version: '1.0',
  mode: 'regression_fixture',
  modules: {
    'payroll_tax.c': {
      module: 'payroll_tax.c',
      status: 'VERIFIED_AFTER_REPAIR',
      c_code:
        '/*\n * Legacy Payroll Tax Engine (v1.4)\n * CODE RED \'26 — VeriModern Demo Module 1\n * Demonstrates: pre-AI local secret scrubbing + C half-away-from-zero rounding\n * and slab boundary semantics.\n */\n#include <math.h>\n#include <stdio.h>\n\n/* Dummy credential constant — must be scrubbed locally before calling Gemini */\n#define DUMMY_API_KEY "__REDACTED_SECRET_1__"\n#define TAX_SERVICE_ID "LEGACY-PAYROLL-01"\n\ndouble compute_annual_tax(double gross_salary, int regime_code) {\n    double taxable = gross_salary;\n    double raw_tax = 0.0;\n    double surcharge = 0.0;\n\n    if (taxable <= 0.0) {\n        return 0.0;\n    }\n\n    /* Standard deduction only applies in regime_code == 0 (old regime) */\n    if (regime_code == 0) {\n        taxable = taxable - 50000.0;\n        if (taxable <= 0.0) {\n            return 0.0;\n        }\n    }\n\n    /* Multi-slab progressive tax with strict boundary at 100000.0 and 500000.0 */\n    if (taxable <= 99999.99) {\n        raw_tax = 0.0;\n    } else if (taxable < 100000.0) {\n        raw_tax = (taxable - 99999.99) * 0.05;\n    } else if (taxable <= 500000.0) {\n        raw_tax = (taxable - 100000.0) * 0.10 + 2500.0;\n    } else {\n        raw_tax = 42500.0 + (taxable - 500000.0) * 0.20;\n    }\n\n    if (regime_code == 2 && taxable > 500000.0) {\n        surcharge = raw_tax * 0.05;\n    }\n\n    /* C half-away-from-zero rounding to nearest integer rupee (unlike Python round()) */\n    return floor((raw_tax + surcharge) + 0.5);\n}',
      python_code:
        'import math\n\n\ndef compute_annual_tax(gross_salary: float, regime_code: int) -> float:\n    taxable = float(gross_salary)\n    raw_tax = 0.0\n    surcharge = 0.0\n\n    if taxable <= 0.0:\n        return 0.0\n\n    if regime_code == 0:\n        taxable = taxable - 50000.0\n        if taxable <= 0.0:\n            return 0.0\n\n    if taxable <= 99999.99:\n        raw_tax = 0.0\n    elif taxable < 100000.0:\n        raw_tax = (taxable - 99999.99) * 0.05\n    elif taxable <= 500000.0:\n        raw_tax = (taxable - 100000.0) * 0.10 + 2500.0\n    else:\n        raw_tax = 42500.0 + (taxable - 500000.0) * 0.20\n\n    if regime_code == 2 and taxable > 500000.0:\n        surcharge = raw_tax * 0.05\n\n    return float(math.floor((raw_tax + surcharge) + 0.5))\n',
      optimized_code:
        'import math\n\n\ndef compute_annual_tax(gross_salary: float, regime_code: int) -> float:\n    taxable = float(gross_salary) - (50000.0 if regime_code == 0 else 0.0)\n    if taxable <= 0.0:\n        return 0.0\n\n    if taxable <= 99999.99:\n        raw_tax = 0.0\n    elif taxable < 100000.0:\n        raw_tax = (taxable - 99999.99) * 0.05\n    elif taxable <= 500000.0:\n        raw_tax = (taxable - 100000.0) * 0.10 + 2500.0\n    else:\n        raw_tax = 42500.0 + (taxable - 500000.0) * 0.20\n\n    total = raw_tax + (raw_tax * 0.05 if regime_code == 2 and taxable > 500000.0 else 0.0)\n    return float(math.floor(total + 0.5))\n',
      optimization_verified: true,
      optimization_notes: [
        'Merged duplicate <= 0.0 guard and standard deduction branch into a single early exit.',
        'Eliminated redundant local variable initialization (raw_tax, surcharge) while preserving exact float evaluation order.',
        'Retained math.floor(total + 0.5) half-away-from-zero rounding; re-verified 50/50 in Docker sandbox.',
      ],
      scrubbed_secrets: [
        {
          identifier: 'DUMMY_API_KEY',
          placeholder: '__REDACTED_SECRET_1__',
          line: 11,
          reason: 'Matched API key constant pattern',
        },
      ],
      line_map: [
        { py_lines: [4, 7], c_lines: [14, 17] },
        { py_lines: [9, 10], c_lines: [19, 21] },
        { py_lines: [12, 15], c_lines: [24, 29] },
        { py_lines: [17, 24], c_lines: [32, 40] },
        { py_lines: [26, 27], c_lines: [42, 44] },
        { py_lines: [29, 29], c_lines: [47, 47] },
      ],
      pass_count: 50,
      total_tests: 50,
      gcov_pct: 94.7,
      latency_ms: 1420,
      repair_attempts: 1,
      counterexample: {
        attempt_failed: 0,
        inputs: { gross_salary: 100005.0, regime_code: 1 },
        c_output: '2501.000000',
        python_output_before_repair: '2500.0',
        python_output_after_repair: '2501.0',
        diagnosis:
          "Pass@1 used Python round(2500.5) banker's rounding (2500) instead of C floor(x + 0.5) half-away-from-zero rounding (2501).",
      },
      functions: [
        {
          name: 'compute_annual_tax',
          status: 'Auto-Fixed',
          c_line_range: [14, 48],
          side_effects: [],
          pass_count: 50,
          total_tests: 50,
          gcov_pct: 94.7,
          latency_ms: 1420,
          repair_attempts: 1,
          c_code:
            'double compute_annual_tax(double gross_salary, int regime_code) {\n    double taxable = gross_salary;\n    double raw_tax = 0.0;\n    double surcharge = 0.0;\n\n    if (taxable <= 0.0) {\n        return 0.0;\n    }\n\n    if (regime_code == 0) {\n        taxable = taxable - 50000.0;\n        if (taxable <= 0.0) {\n            return 0.0;\n        }\n    }\n\n    if (taxable <= 99999.99) {\n        raw_tax = 0.0;\n    } else if (taxable < 100000.0) {\n        raw_tax = (taxable - 99999.99) * 0.05;\n    } else if (taxable <= 500000.0) {\n        raw_tax = (taxable - 100000.0) * 0.10 + 2500.0;\n    } else {\n        raw_tax = 42500.0 + (taxable - 500000.0) * 0.20;\n    }\n\n    if (regime_code == 2 && taxable > 500000.0) {\n        surcharge = raw_tax * 0.05;\n    }\n\n    return floor((raw_tax + surcharge) + 0.5);\n}',
          python_code:
            'import math\n\n\ndef compute_annual_tax(gross_salary: float, regime_code: int) -> float:\n    taxable = float(gross_salary)\n    raw_tax = 0.0\n    surcharge = 0.0\n\n    if taxable <= 0.0:\n        return 0.0\n\n    if regime_code == 0:\n        taxable = taxable - 50000.0\n        if taxable <= 0.0:\n            return 0.0\n\n    if taxable <= 99999.99:\n        raw_tax = 0.0\n    elif taxable < 100000.0:\n        raw_tax = (taxable - 99999.99) * 0.05\n    elif taxable <= 500000.0:\n        raw_tax = (taxable - 100000.0) * 0.10 + 2500.0\n    else:\n        raw_tax = 42500.0 + (taxable - 500000.0) * 0.20\n\n    if regime_code == 2 and taxable > 500000.0:\n        surcharge = raw_tax * 0.05\n\n    return float(math.floor((raw_tax + surcharge) + 0.5))\n',
          optimized_code:
            'import math\n\n\ndef compute_annual_tax(gross_salary: float, regime_code: int) -> float:\n    taxable = float(gross_salary) - (50000.0 if regime_code == 0 else 0.0)\n    if taxable <= 0.0:\n        return 0.0\n\n    if taxable <= 99999.99:\n        raw_tax = 0.0\n    elif taxable < 100000.0:\n        raw_tax = (taxable - 99999.99) * 0.05\n    elif taxable <= 500000.0:\n        raw_tax = (taxable - 100000.0) * 0.10 + 2500.0\n    else:\n        raw_tax = 42500.0 + (taxable - 500000.0) * 0.20\n\n    total = raw_tax + (raw_tax * 0.05 if regime_code == 2 and taxable > 500000.0 else 0.0)\n    return float(math.floor(total + 0.5))\n',
          optimization_verified: true,
          optimization_notes: [
            'Merged duplicate <= 0.0 guard and standard deduction branch into a single early exit.',
            'Eliminated redundant local variable initialization (raw_tax, surcharge) while preserving exact float evaluation order.',
            'Retained math.floor(total + 0.5) half-away-from-zero rounding; re-verified 50/50 in Docker sandbox.',
          ],
          line_map: [
            { py_lines: [4, 7], c_lines: [14, 17] },
            { py_lines: [9, 10], c_lines: [19, 21] },
            { py_lines: [12, 15], c_lines: [24, 29] },
            { py_lines: [17, 24], c_lines: [32, 40] },
            { py_lines: [26, 27], c_lines: [42, 44] },
            { py_lines: [29, 29], c_lines: [47, 47] },
          ],
          counterexample: {
            attempt_failed: 0,
            inputs: { gross_salary: 100005.0, regime_code: 1 },
            c_output: '2501.000000',
            python_output_before_repair: '2500.0',
            python_output_after_repair: '2501.0',
            diagnosis:
              "Pass@1 used Python round(2500.5) banker's rounding (2500) instead of C floor(x + 0.5) half-away-from-zero rounding (2501).",
          },
          parameters: [
            { name: 'gross_salary', type: 'double', defaultValue: '100005.0' },
            { name: 'regime_code', type: 'int', defaultValue: '1' },
          ],
        },
      ],
      manifest: {
        manifest_version: '1.0',
        module: 'payroll_tax.c',
        verification_mode: 'Differential Verification (50 Contract-Guided Cases)',
        status: 'VERIFIED_AFTER_REPAIR',
        repair_attempts_used: 1,
        end_to_end_latency_ms: 1420,
        gcov_c_branch_coverage_pct: 94.7,
        artifacts_sha256: {
          original_c_source:
            'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
          verified_python3:
            '8f434346648f6b96df89dda901c5176b10a6d83961dd3c1ac88b59b2dc327aa4',
          test_vectors_json:
            '2c26b46b68ffc68ff99b453c1d30413413422d706483bfa0f98a5e886266e7ae',
          gcov_summary:
            '4b227777d4dd1fc61c6f884f48641d02b4d121d3fd328cb08b5531fcacdabf8a',
        },
        signature: {
          algorithm: 'Ed25519',
          trusted_key_id: 'strawhats-round2-pinned-ed25519',
          signature_b64:
            'MOCK_ED25519_SIGNATURE_REPLACE_WITH_BACKEND_SIGNED_PAYLOAD==',
        },
      },
    },
    'ledger_modulo.c': {
      module: 'ledger_modulo.c',
      status: 'VERIFIED_AFTER_REPAIR',
      c_code:
        '/*\n * Legacy Ledger Bucket Checksum (v2.1)\n * CODE RED \'26 — VeriModern Demo Module 2\n * Demonstrates: C truncating integer division (/) and C signed remainder (%)\n * vs. Python\'s floor division (//) and positive modulo (%) on negative inputs.\n */\n#include <stdio.h>\n\nint compute_bucket_checksum(int delta_amount, int num_buckets) {\n    if (num_buckets == 0) {\n        return 0;\n    }\n\n    /* C truncates toward zero: e.g. -7 / 3 == -2, -7 % 3 == -1 */\n    int quotient = delta_amount / num_buckets;\n    int remainder = delta_amount % num_buckets;\n\n    /* Combine bucket index and signed offset into deterministic ledger checksum */\n    int checksum = (quotient * 31) + remainder;\n\n    if (delta_amount < 0 && remainder != 0) {\n        checksum -= 7;\n    }\n\n    return checksum;\n}',
      python_code:
        'import math\n\n\ndef compute_bucket_checksum(delta_amount: int, num_buckets: int) -> int:\n    if num_buckets == 0:\n        return 0\n\n    quotient = int(delta_amount / num_buckets)\n    remainder = int(math.fmod(delta_amount, num_buckets))\n\n    checksum = (quotient * 31) + remainder\n\n    if delta_amount < 0 and remainder != 0:\n        checksum -= 7\n\n    return checksum\n',
      optimized_code:
        'def compute_bucket_checksum(delta_amount: int, num_buckets: int) -> int:\n    if num_buckets == 0:\n        return 0\n\n    quotient = int(delta_amount / num_buckets)\n    remainder = delta_amount - quotient * num_buckets\n    checksum = quotient * 31 + remainder\n    return checksum - 7 if delta_amount < 0 and remainder else checksum\n',
      optimization_verified: true,
      optimization_notes: [
        'Removed math module import by computing C signed remainder in pure integer arithmetic (a - q * b).',
        'Condensed negative-remainder penalty into a single conditional expression.',
        'Re-verified 50/50 exact parity against compiled C binary in Docker sandbox.',
      ],
      scrubbed_secrets: [],
      line_map: [
        { py_lines: [4, 6], c_lines: [9, 12] },
        { py_lines: [8, 9], c_lines: [15, 16] },
        { py_lines: [11, 11], c_lines: [19, 19] },
        { py_lines: [13, 14], c_lines: [21, 23] },
        { py_lines: [16, 16], c_lines: [25, 25] },
      ],
      pass_count: 50,
      total_tests: 50,
      gcov_pct: 100.0,
      latency_ms: 1185,
      repair_attempts: 1,
      counterexample: {
        attempt_failed: 0,
        inputs: { delta_amount: -7, num_buckets: 3 },
        c_output: '-70',
        python_output_before_repair: '-98',
        python_output_after_repair: '-70',
        diagnosis:
          'Pass@1 used Python floor division (// -> -3) and positive modulo (% -> 2) instead of C truncating division (int(a / b) -> -2) and signed remainder (math.fmod -> -1).',
      },
      functions: [
        {
          name: 'compute_bucket_checksum',
          status: 'Auto-Fixed',
          c_line_range: [9, 26],
          side_effects: [],
          pass_count: 50,
          total_tests: 50,
          gcov_pct: 100.0,
          latency_ms: 1185,
          repair_attempts: 1,
          c_code:
            'int compute_bucket_checksum(int delta_amount, int num_buckets) {\n    if (num_buckets == 0) {\n        return 0;\n    }\n    int quotient = delta_amount / num_buckets;\n    int remainder = delta_amount % num_buckets;\n    int checksum = (quotient * 31) + remainder;\n    if (delta_amount < 0 && remainder != 0) {\n        checksum -= 7;\n    }\n    return checksum;\n}',
          python_code:
            'import math\n\n\ndef compute_bucket_checksum(delta_amount: int, num_buckets: int) -> int:\n    if num_buckets == 0:\n        return 0\n\n    quotient = int(delta_amount / num_buckets)\n    remainder = int(math.fmod(delta_amount, num_buckets))\n\n    checksum = (quotient * 31) + remainder\n\n    if delta_amount < 0 and remainder != 0:\n        checksum -= 7\n\n    return checksum\n',
          optimized_code:
            'def compute_bucket_checksum(delta_amount: int, num_buckets: int) -> int:\n    if num_buckets == 0:\n        return 0\n\n    quotient = int(delta_amount / num_buckets)\n    remainder = delta_amount - quotient * num_buckets\n    checksum = quotient * 31 + remainder\n    return checksum - 7 if delta_amount < 0 and remainder else checksum\n',
          optimization_verified: true,
          optimization_notes: [
            'Removed math module import by computing C signed remainder in pure integer arithmetic (a - q * b).',
            'Condensed negative-remainder penalty into a single conditional expression.',
            'Re-verified 50/50 exact parity against compiled C binary in Docker sandbox.',
          ],
          line_map: [
            { py_lines: [4, 6], c_lines: [9, 12] },
            { py_lines: [8, 9], c_lines: [15, 16] },
            { py_lines: [11, 11], c_lines: [19, 19] },
            { py_lines: [13, 14], c_lines: [21, 23] },
            { py_lines: [16, 16], c_lines: [25, 25] },
          ],
          counterexample: {
            attempt_failed: 0,
            inputs: { delta_amount: -7, num_buckets: 3 },
            c_output: '-70',
            python_output_before_repair: '-98',
            python_output_after_repair: '-70',
            diagnosis:
              'Pass@1 used Python floor division (// -> -3) and positive modulo (% -> 2) instead of C truncating division (int(a / b) -> -2) and signed remainder (math.fmod -> -1).',
          },
          parameters: [
            { name: 'delta_amount', type: 'int', defaultValue: '-7' },
            { name: 'num_buckets', type: 'int', defaultValue: '3' },
          ],
        },
      ],
      manifest: {
        manifest_version: '1.0',
        module: 'ledger_modulo.c',
        verification_mode: 'Differential Verification (50 Contract-Guided Cases)',
        status: 'VERIFIED_AFTER_REPAIR',
        repair_attempts_used: 1,
        end_to_end_latency_ms: 1185,
        gcov_c_branch_coverage_pct: 100.0,
        artifacts_sha256: {
          original_c_source:
            '6b86b273ff34fce19d6b804eff5a3f5747ada4eaa22f1d49c01e52ddb7875b4b',
          verified_python3:
            'd4735e3a265e16eee03f59718b9b5d03019c07d8b6c51f90da3a666eec13ab35',
          test_vectors_json:
            '4e07408562bedb8b60ce05c1decfe3ad16b72230967de01f640b7e4729b49fce',
          gcov_summary:
            'ef2d127de37b942baad06145e54b0c619a1f22327b2ebbcfbec78f5564afe39d',
        },
        signature: {
          algorithm: 'Ed25519',
          trusted_key_id: 'strawhats-round2-pinned-ed25519',
          signature_b64:
            'MOCK_ED25519_SIGNATURE_REPLACE_WITH_BACKEND_SIGNED_PAYLOAD==',
        },
      },
    },
    'legacy_io_audit.c': {
      module: 'legacy_io_audit.c',
      status: 'MANUAL_STUB_REQUIRED',
      c_code:
        '/*\n * Legacy I/O & Telemetry Audit Routine (v1.9)\n * CODE RED \'26 — VeriModern Demo Module 3\n * Demonstrates: Unsupported file/network side-effect calls (fopen, socket)\n * that tree-sitter-c must flag upfront as MANUAL STUB REQUIRED.\n */\n#include <stdio.h>\n#include <sys/socket.h>\n#include <unistd.h>\n\nint reconcile_audit_batch(int batch_id, int record_count) {\n    FILE *fp = fopen("audit.log", "a");\n    if (fp == NULL) {\n        return -1;\n    }\n\n    fprintf(fp, "BATCH=%d RECORDS=%d\\n", batch_id, record_count);\n    fclose(fp);\n\n    int sock_fd = socket(AF_INET, SOCK_STREAM, 0);\n    if (sock_fd < 0) {\n        return -2;\n    }\n\n    close(sock_fd);\n    return record_count;\n}',
      python_code:
        '# MANUAL STUB REQUIRED: Side-effecting C calls detected (fopen, fclose, socket).\n# Quarantined by VeriModern AST Security Gate before LLM translation.\n\ndef reconcile_audit_batch(batch_id: int, record_count: int) -> int:\n    raise NotImplementedError(\n        "MANUAL STUB REQUIRED: Replace file I/O (fopen/fclose) and network (socket) calls with managed adapters."\n    )\n',
      optimized_code: null,
      optimization_verified: false,
      optimization_notes: [],
      scrubbed_secrets: [],
      line_map: [{ py_lines: [4, 7], c_lines: [11, 27] }],
      pass_count: 0,
      total_tests: 0,
      gcov_pct: 0.0,
      latency_ms: 48,
      repair_attempts: 0,
      counterexample: null,
      functions: [
        {
          name: 'reconcile_audit_batch',
          status: 'Manual Stub Required',
          c_line_range: [11, 27],
          side_effects: [
            { call: 'fopen', line: 12, category: 'FILE_IO' },
            { call: 'fclose', line: 18, category: 'FILE_IO' },
            { call: 'socket', line: 20, category: 'NETWORK_IO' },
          ],
          pass_count: 0,
          total_tests: 0,
          gcov_pct: 0.0,
          latency_ms: 48,
          repair_attempts: 0,
          c_code:
            'int reconcile_audit_batch(int batch_id, int record_count) {\n    FILE *fp = fopen("audit.log", "a");\n    if (fp == NULL) {\n        return -1;\n    }\n\n    fprintf(fp, "BATCH=%d RECORDS=%d\\n", batch_id, record_count);\n    fclose(fp);\n\n    int sock_fd = socket(AF_INET, SOCK_STREAM, 0);\n    if (sock_fd < 0) {\n        return -2;\n    }\n\n    close(sock_fd);\n    return record_count;\n}',
          python_code:
            '# MANUAL STUB REQUIRED: Side-effecting C calls detected (fopen, fclose, socket).\n# Quarantined by VeriModern AST Security Gate before LLM translation.\n\ndef reconcile_audit_batch(batch_id: int, record_count: int) -> int:\n    raise NotImplementedError(\n        "MANUAL STUB REQUIRED: Replace file I/O (fopen/fclose) and network (socket) calls with managed adapters."\n    )\n',
          optimized_code: null,
          optimization_verified: false,
          optimization_notes: [],
          line_map: [{ py_lines: [4, 7], c_lines: [11, 27] }],
          counterexample: null,
          parameters: [
            { name: 'batch_id', type: 'int', defaultValue: '42' },
            { name: 'record_count', type: 'int', defaultValue: '128' },
          ],
        },
      ],
      manifest: null,
    },
  },
};

export const SAMPLE_MODULE_ORDER = [
  'payroll_tax.c',
  'ledger_modulo.c',
  'legacy_io_audit.c',
] as const;

export const SANDBOX_FLAGS = [
  '--rm',
  '--network=none',
  '--read-only',
  '--cap-drop=ALL',
  '--security-opt=no-new-privileges',
  '--tmpfs /work:rw,exec,nosuid,size=64m',
  '--memory=256m',
  '--cpus=1.0',
  '--pids-limit=64',
  '--user 1000:1000',
  '-v <job_dir>:/input:ro',
  'verimodern-sandbox:latest',
];

export const MOCK_GCOV_TRACES: Record<string, string> = {
  'payroll_tax.c': `File 'payroll_tax.c'
Lines executed:96.43% of 28
Branches executed:100.00% of 18
Taken at least once:94.74% of 18
Calls executed:100.00% of 2
Creating 'payroll_tax.c.gcov'

  branch  0 taken 14% (fallthrough)
  branch  1 taken 86%
  branch  2 taken 42% (regime_code == 0)
  branch  3 taken 58%
  branch  4 taken 28% (taxable <= 99999.99)
  branch  5 taken 72%
  branch  6 taken 0%  (99999.99 < taxable < 100000.0 — sub-cent window)
  branch  7 taken 44% (taxable <= 500000.0)
  branch  8 taken 28% (taxable > 500000.0)
  branch  9 taken 16% (regime_code == 2 && taxable > 500000.0)`,
  'ledger_modulo.c': `File 'ledger_modulo.c'
Lines executed:100.00% of 11
Branches executed:100.00% of 8
Taken at least once:100.00% of 8
Calls executed:100.00% of 0
Creating 'ledger_modulo.c.gcov'

  branch  0 taken 18% (num_buckets == 0)
  branch  1 taken 82%
  branch  2 taken 46% (delta_amount < 0)
  branch  3 taken 54%
  branch  4 taken 38% (remainder != 0)
  branch  5 taken 62%`,
  'legacy_io_audit.c': `AST SECURITY GATE QUARANTINE
Compilation and differential fuzzing skipped.
Side-effect calls detected:
  - fopen  (line 12, FILE_IO)
  - fclose (line 18, FILE_IO)
  - socket (line 20, NETWORK_IO)
No gcov coverage artifact emitted.`,
};

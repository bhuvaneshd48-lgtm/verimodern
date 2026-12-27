/*
 * Legacy Payroll Tax Core (v1.0) — Primary VeriModern Demo Module
 * Demonstrates:
 *   - Pre-AI local secret scrubbing (DUMMY_API_KEY -> __REDACTED_SECRET_1__)
 *   - Negative integer division trap (adj = -7: C -2 vs Python // -3)
 *   - Preserved business boundaries (monthly = 25000 -> taxable <= 0 -> 0)
 *   - Signed 32-bit overflow UB (monthly = 200000000 -> NO RELIABLE ANSWER)
 */
#include <stdio.h>

#define DUMMY_API_KEY "TEST_FAKE_PAYROLL_KEY_2026"

int tax(int monthly, int adj) {
    int taxable = monthly * 12 - 300000;
    if (taxable <= 0) {
        return 0;
    }
    int base = taxable / 10;
    int bonus = (adj / 3) * 100;
    int total = base + bonus;
    return total < 0 ? 0 : total;
}

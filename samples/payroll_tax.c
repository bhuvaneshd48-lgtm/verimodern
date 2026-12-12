/*
 * Legacy Payroll Tax Engine (v1.4)
 * CODE RED '26 — VeriModern Demo Module 1
 * Demonstrates: pre-AI local secret scrubbing + C half-away-from-zero rounding
 * and slab boundary semantics.
 */
#include <math.h>
#include <stdio.h>

/* Dummy credential constant — must be scrubbed locally before calling Gemini */
#define DUMMY_API_KEY "TEST_FAKE_PAYROLL_KEY_998877"
#define TAX_SERVICE_ID "LEGACY-PAYROLL-01"

double compute_annual_tax(double gross_salary, int regime_code) {
    double taxable = gross_salary;
    double raw_tax = 0.0;
    double surcharge = 0.0;

    if (taxable <= 0.0) {
        return 0.0;
    }

    /* Standard deduction only applies in regime_code == 0 (old regime) */
    if (regime_code == 0) {
        taxable = taxable - 50000.0;
        if (taxable <= 0.0) {
            return 0.0;
        }
    }

    /* Multi-slab progressive tax with strict boundary at 100000.0 and 500000.0 */
    if (taxable <= 99999.99) {
        raw_tax = 0.0;
    } else if (taxable < 100000.0) {
        raw_tax = (taxable - 99999.99) * 0.05;
    } else if (taxable <= 500000.0) {
        raw_tax = (taxable - 100000.0) * 0.10 + 2500.0;
    } else {
        raw_tax = 42500.0 + (taxable - 500000.0) * 0.20;
    }

    if (regime_code == 2 && taxable > 500000.0) {
        surcharge = raw_tax * 0.05;
    }

    /* C half-away-from-zero rounding to nearest integer rupee (unlike Python round()) */
    return floor((raw_tax + surcharge) + 0.5);
}

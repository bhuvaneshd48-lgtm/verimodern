/*
 * Legacy Compound Interest Calculator (v2.0)
 * Demonstrates: C half-away-from-zero rounding (floor(x + 0.5))
 * on fractional currency amounts vs. Python banker's rounding round().
 */
#include <math.h>
#include <stdio.h>

double compute_interest_rupees(double principal, double rate_pct) {
    if (principal <= 0.0 || rate_pct <= 0.0) {
        return 0.0;
    }
    double amount = principal * (1.0 + (rate_pct / 100.0));
    double interest = amount - principal;
    return floor(interest + 0.5);
}

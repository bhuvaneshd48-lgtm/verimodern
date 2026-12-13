/*
 * VeriModern 16-Function Evaluation Benchmark Corpus (benchmarks/corpus.c)
 * Covers tax slabs, negative modulo/division, rounding, bit manipulation,
 * overflow wrapping, clamping, GCD, Collatz, Fibonacci, leap year, and checksums.
 */
#include <math.h>
#include <stdint.h>

double compute_annual_tax(double gross_salary, int regime_code) {
    double taxable = gross_salary;
    double raw_tax = 0.0;
    double surcharge = 0.0;
    if (taxable <= 0.0) return 0.0;
    if (regime_code == 0) {
        taxable -= 50000.0;
        if (taxable <= 0.0) return 0.0;
    }
    if (taxable <= 99999.99) raw_tax = 0.0;
    else if (taxable < 100000.0) raw_tax = (taxable - 99999.99) * 0.05;
    else if (taxable <= 500000.0) raw_tax = (taxable - 100000.0) * 0.10 + 2500.0;
    else raw_tax = 42500.0 + (taxable - 500000.0) * 0.20;
    if (regime_code == 2 && taxable > 500000.0) surcharge = raw_tax * 0.05;
    return floor((raw_tax + surcharge) + 0.5);
}

int compute_bucket_checksum(int delta_amount, int num_buckets) {
    if (num_buckets == 0) return 0;
    int q = delta_amount / num_buckets;
    int r = delta_amount % num_buckets;
    int c = (q * 31) + r;
    if (delta_amount < 0 && r != 0) c -= 7;
    return c;
}

int c_trunc_div_pair(int a, int b) {
    if (b == 0) return 0;
    return a / b;
}

int c_signed_mod_pair(int a, int b) {
    if (b == 0) return 0;
    return a % b;
}

double c_half_away_round(double x) {
    if (x >= 0.0) return floor(x + 0.5);
    return ceil(x - 0.5);
}

int clamp_int(int val, int lo, int hi) {
    if (val < lo) return lo;
    if (val > hi) return hi;
    return val;
}

int abs_diff(int a, int b) {
    return (a >= b) ? (a - b) : (b - a);
}

int is_leap_year(int year) {
    if (year % 400 == 0) return 1;
    if (year % 100 == 0) return 0;
    return (year % 4 == 0) ? 1 : 0;
}

int gcd_euclid(int a, int b) {
    if (a < 0) a = -a;
    if (b < 0) b = -b;
    while (b != 0) {
        int t = a % b;
        a = b;
        b = t;
    }
    return a;
}

int fib_iter(int n) {
    if (n <= 0) return 0;
    if (n == 1) return 1;
    int a = 0, b = 1;
    for (int i = 2; i <= n && i <= 40; i++) {
        int next = a + b;
        a = b;
        b = next;
    }
    return b;
}

int collatz_steps(int n) {
    if (n <= 1) return 0;
    int steps = 0;
    int cur = (n > 10000) ? 10000 : n;
    while (cur > 1 && steps < 500) {
        if (cur % 2 == 0) cur = cur / 2;
        else cur = 3 * cur + 1;
        steps++;
    }
    return steps;
}

int popcount_u32(int x) {
    unsigned int v = (unsigned int)x;
    int count = 0;
    while (v != 0) {
        count += (int)(v & 1u);
        v >>= 1;
    }
    return count;
}

int is_power_of_two(int x) {
    if (x <= 0) return 0;
    return ((x & (x - 1)) == 0) ? 1 : 0;
}

int int32_wrap_add(int a, int b) {
    unsigned int ua = (unsigned int)a;
    unsigned int ub = (unsigned int)b;
    return (int)(ua + ub);
}

int disc_sign(int a, int b, int c) {
    long d = (long)b * (long)b - 4L * (long)a * (long)c;
    if (d > 0) return 1;
    if (d < 0) return -1;
    return 0;
}

int fold_hash(int seed, int step) {
    unsigned int h = (unsigned int)seed;
    h = h * 1103515245u + (unsigned int)step;
    return (int)((h >> 16) & 0x7FFFu);
}

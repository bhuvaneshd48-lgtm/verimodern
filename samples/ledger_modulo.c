/*
 * Legacy Ledger Bucket Checksum (v2.1)
 * CODE RED '26 — VeriModern Demo Module 2
 * Demonstrates: C truncating integer division (/) and C signed remainder (%)
 * vs. Python's floor division (//) and positive modulo (%) on negative inputs.
 */
#include <stdio.h>

int compute_bucket_checksum(int delta_amount, int num_buckets) {
    if (num_buckets == 0) {
        return 0;
    }

    /* C truncates toward zero: e.g. -7 / 3 == -2, -7 % 3 == -1 */
    int quotient = delta_amount / num_buckets;
    int remainder = delta_amount % num_buckets;

    /* Combine bucket index and signed offset into deterministic ledger checksum */
    int checksum = (quotient * 31) + remainder;

    if (delta_amount < 0 && remainder != 0) {
        checksum -= 7;
    }

    return checksum;
}

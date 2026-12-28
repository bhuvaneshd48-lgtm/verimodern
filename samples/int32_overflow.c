/*
 * Legacy 32-Bit Rolling Counter (v1.2)
 * Demonstrates: C 32-bit two's-complement wrap-around on overflow
 * vs. Python's arbitrary-precision integers (plus local secret scrubbing).
 */
#include <stdio.h>

#define HARDWARE_TOKEN "HW_FAKE_TOKEN_4421"

int wrap_counter_add(int current_val, int delta) {
    unsigned int ua = (unsigned int)current_val;
    unsigned int ub = (unsigned int)delta;
    unsigned int sum = ua + ub;
    return (int)sum;
}

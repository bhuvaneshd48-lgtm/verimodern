/*
 * Legacy Telemetry Bit-Field Extractor (v1.0)
 * Demonstrates: C unsigned right shift (uint32_t) and bitmasking
 * vs. Python's signed arithmetic shifts on negative integers.
 */
#include <stdio.h>

int extract_telemetry_bits(int raw_packet, int shift_amt) {
    if (shift_amt < 0 || shift_amt > 24) {
        return 0;
    }
    unsigned int u = (unsigned int)raw_packet;
    unsigned int shifted = u >> shift_amt;
    return (int)(shifted & 0xFFu);
}

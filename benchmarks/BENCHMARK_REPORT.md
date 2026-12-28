# VeriModern 16-Function Evaluation Benchmark Report

- **Functions evaluated**: 16
- **Naive Pass@1**: 10/16 (62.5%)
- **VeriModern Post-Repair**: 16/16 (100.0%)
- **Semantic Bugs Caught & Fixed**: 6
- **Total Runtime**: 42050 ms

| Function | Naive Pass | VeriModern Pass | Retries | Bug Caught | Latency (ms) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| `compute_annual_tax` | 48/50 (MISMATCH) | 50/50 (VERIFIED) | 1 | YES | 977 |
| `compute_bucket_checksum` | 36/50 (MISMATCH) | 50/50 (VERIFIED) | 1 | YES | 1015 |
| `c_trunc_div_pair` | 36/50 (MISMATCH) | 50/50 (VERIFIED) | 1 | YES | 1044 |
| `c_signed_mod_pair` | 36/50 (MISMATCH) | 50/50 (VERIFIED) | 1 | YES | 1001 |
| `c_half_away_round` | 47/50 (MISMATCH) | 50/50 (VERIFIED) | 1 | YES | 1009 |
| `clamp_int` | 50/50 (VERIFIED) | 50/50 (VERIFIED) | 0 | — | 972 |
| `abs_diff` | 50/50 (VERIFIED) | 50/50 (VERIFIED) | 0 | — | 935 |
| `is_leap_year` | 50/50 (VERIFIED) | 50/50 (VERIFIED) | 0 | — | 896 |
| `gcd_euclid` | 50/50 (VERIFIED) | 50/50 (VERIFIED) | 0 | — | 989 |
| `fib_iter` | 50/50 (VERIFIED) | 50/50 (VERIFIED) | 0 | — | 824 |
| `collatz_steps` | 50/50 (VERIFIED) | 50/50 (VERIFIED) | 0 | — | 973 |
| `popcount_u32` | 50/50 (VERIFIED) | 50/50 (VERIFIED) | 0 | — | 1104 |
| `is_power_of_two` | 50/50 (VERIFIED) | 50/50 (VERIFIED) | 0 | — | 894 |
| `int32_wrap_add` | 43/50 (MISMATCH) | 50/50 (VERIFIED) | 1 | YES | 978 |
| `disc_sign` | 50/50 (VERIFIED) | 50/50 (VERIFIED) | 0 | — | 1088 |
| `fold_hash` | 50/50 (VERIFIED) | 50/50 (VERIFIED) | 0 | — | 934 |

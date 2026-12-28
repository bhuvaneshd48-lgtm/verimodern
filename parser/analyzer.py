"""Single entry point combining scrubbing, parsing, gating, and harness generation."""

from __future__ import annotations

try:
    from .ast_parser import extract_functions
    from .harness_gen import generate_harness
    from .scrubber import scrub_secrets
    from .side_effect_gate import scan_side_effects
except ImportError:
    from ast_parser import extract_functions
    from harness_gen import generate_harness
    from scrubber import scrub_secrets
    from side_effect_gate import scan_side_effects


def analyze_c_source(raw_c: str) -> dict:
    """Run the full VeriModern local C analysis pipeline on ``raw_c``."""
    scrubbed_c, redactions = scrub_secrets(raw_c)
    extracted = extract_functions(scrubbed_c)
    functions, flagged_stubs = scan_side_effects(extracted)

    primary_function = next(
        (fn for fn in functions if fn.get("is_pure")),
        functions[0] if functions else None,
    )

    harness_c = (
        generate_harness(scrubbed_c, primary_function)
        if primary_function is not None
        else ""
    )

    return {
        "scrubbed_c": scrubbed_c,
        "redactions": redactions,
        "functions": functions,
        "flagged_stubs": flagged_stubs,
        "primary_function": primary_function,
        "harness_c": harness_c,
    }

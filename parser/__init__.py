"""VeriModern AST Parser, Side-Effect Security Gate & Local Secret Scrubber."""

from .c_analyzer import (
    FunctionAnalysis,
    ModuleAnalysis,
    ParameterSpec,
    SIDE_EFFECT_CALLS,
    ScrubbedSecret,
    SideEffect,
    analyze_c_module,
    generate_harness_c,
    scrub_secrets,
)

__all__ = [
    "FunctionAnalysis",
    "ModuleAnalysis",
    "ParameterSpec",
    "SIDE_EFFECT_CALLS",
    "ScrubbedSecret",
    "SideEffect",
    "analyze_c_module",
    "generate_harness_c",
    "scrub_secrets",
]

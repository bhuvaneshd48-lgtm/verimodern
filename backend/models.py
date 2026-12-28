"""Pydantic contracts for the VeriModern backend guide."""

from __future__ import annotations

from typing import Any

from pydantic import BaseModel, Field


class ModernizeRequest(BaseModel):
    filename: str = Field(default="payroll_tax.c")
    raw_c: str | None = None


class OptimizeRequest(BaseModel):
    verified_python: str
    raw_c: str = ""
    module_name: str = "payroll_tax.c"
    function_name: str = "compute_annual_tax"


class VerifyManifestRequest(BaseModel):
    payload: dict[str, Any] | None = None
    manifest: dict[str, Any] | None = None
    signature: str | None = None

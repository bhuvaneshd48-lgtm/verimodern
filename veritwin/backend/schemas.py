"""Strict Pydantic v2 contracts for VeriTwin (ShopTwin Edition)."""

from __future__ import annotations

from typing import Any, Literal
from pydantic import BaseModel, Field


RuleStatus = Literal["pending", "approved", "dead_code"]
ParityStatus = Literal["strict_match", "intentional_delta", "mismatch"]
GraphNodeStatus = Literal["emerald", "amber", "crimson", "violet_dashed"]


class CartItemInput(BaseModel):
    sku: str
    name: str
    unit_price: float
    qty: int


class CheckoutPayload(BaseModel):
    order_id: str | None = None
    items: list[CartItemInput]
    coupons: list[str] = Field(default_factory=list)
    use_supercoins: bool = False
    supercoins_balance: int = 500
    pincode: str = "560064"
    payment_method: Literal["UPI", "COD"] = "UPI"
    customer_name: str = "Aditi Sharma"
    customer_phone: str = "+91-9876543210"
    customer_email: str = "aditi.sharma@example.com"
    shipping_address: str = "42 Indiranagar 100ft Rd, Bengaluru"
    checkout_timestamp: str = "2026-10-15T18:30:00Z"


class BusinessRule(BaseModel):
    rule_id: str
    name: str
    plain_english: str
    condition: str
    action: str
    legacy_start_line: int
    legacy_end_line: int
    variables_used: list[str] = Field(default_factory=list)
    edge_cases: list[str] = Field(default_factory=list)
    confidence_score: float = Field(ge=0.0, le=1.0)
    status: RuleStatus = "pending"


class LineMapping(BaseModel):
    mapping_id: str
    rule_id: str
    legacy_range: tuple[int, int]
    modern_file: str
    modern_function: str
    modern_range: tuple[int, int]


class FieldDiff(BaseModel):
    field: str
    legacy_val: Any
    modern_val: Any
    rule_id: str


class ParityDiffResult(BaseModel):
    test_id: str
    payload: dict[str, Any]
    legacy_output: dict[str, Any]
    modern_output: dict[str, Any]
    status: ParityStatus
    field_diffs: list[FieldDiff] = Field(default_factory=list)
    legacy_latency_ms: float
    modern_latency_ms: float
    human_approved: bool = False


class PluginConfig(BaseModel):
    fraud_scorer_enabled: bool = True
    pii_redactor_enabled: bool = True
    async_invoice_enabled: bool = True


class LoadTestRequest(BaseModel):
    total_requests: int = Field(default=1000, ge=20, le=5000)


class LoadTestResult(BaseModel):
    total_requests: int
    legacy_rps: float
    modern_rps: float
    legacy_p95_ms: float
    modern_p95_ms: float
    speedup_factor: float
    parity_held_pct: float
    sample_series: list[dict[str, Any]] = Field(default_factory=list)


class GraphNodeData(BaseModel):
    label: str
    side: Literal["legacy", "modern", "plugin"]
    rule_id: str
    file_path: str
    function_name: str
    line_range: tuple[int, int]
    parity_status: GraphNodeStatus
    summary: str
    legacy_code_snippet: str = ""
    modern_code_snippet: str = ""
    failing_diff: FieldDiff | None = None
    failing_payload: dict[str, Any] | None = None


class GraphNode(BaseModel):
    id: str
    type: str = "veritwinNode"
    position: dict[str, float]
    data: GraphNodeData


class GraphEdge(BaseModel):
    id: str
    source: str
    target: str
    label: str = ""
    rule_id: str = ""
    animated: bool = False
    parity_status: GraphNodeStatus = "emerald"


class GraphPayload(BaseModel):
    nodes: list[GraphNode]
    edges: list[GraphEdge]
    parity_pct: float
    mismatch_count: int
    active_trace_ids: list[str] = Field(default_factory=list)


class RuleApprovalUpdate(BaseModel):
    rule_id: str
    status: RuleStatus
    plain_english: str | None = None
    condition: str | None = None
    action: str | None = None


class ApproveRulesRequest(BaseModel):
    updates: list[RuleApprovalUpdate]


class RepairRequest(BaseModel):
    rule_id: str = "BANK_OFFER_03"
    test_id: str | None = None
    failing_payload: dict[str, Any] | None = None
    field_diffs: list[FieldDiff] = Field(default_factory=list)


class DeltaApprovalRequest(BaseModel):
    test_id: str
    approved: bool = True

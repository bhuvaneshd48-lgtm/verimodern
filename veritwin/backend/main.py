"""VeriModern (ShopTwin Edition) FastAPI Gateway."""

from __future__ import annotations

import os
import sys
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
from fastapi import BackgroundTasks, FastAPI
from fastapi.middleware.cors import CORSMiddleware

BACKEND_DIR = Path(__file__).resolve().parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

load_dotenv(BACKEND_DIR.parent / ".env")
load_dotenv(BACKEND_DIR / ".env")

from ast_analyzer import LEGACY_FILE, compute_static_metrics, read_numbered_lines
from diff_harness import run_differential_harness, run_load_test, run_single_dual
from gemini_pipeline import (
    COUPONS_FILE,
    extract_business_rules,
    generate_line_mappings,
    repair_modern_service,
    reset_demo_bug,
)
from modern_engine.plugins.async_invoice import INVOICE_DISPATCH_LOG
from schemas import (
    ApproveRulesRequest,
    BusinessRule,
    CheckoutPayload,
    DeltaApprovalRequest,
    GraphEdge,
    GraphNode,
    GraphNodeData,
    GraphPayload,
    LoadTestRequest,
    LoadTestResult,
    ParityDiffResult,
    PluginConfig,
    RepairRequest,
)

app = FastAPI(
    title="VeriModern (ShopTwin Edition)",
    version="1.0.0",
    description="End-to-End Legacy Modernization & Live Dual-Execution Proof",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173", "*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# In-memory workbench state synchronized across tabs
_PLUGIN_CONFIG = PluginConfig()
_RULES_CACHE: list[BusinessRule] = []
_APPROVED_DELTAS: set[str] = set()
_LAST_TRACE_IDS: list[str] = []


def _get_rules() -> list[BusinessRule]:
    global _RULES_CACHE
    if not _RULES_CACHE:
        _RULES_CACHE, _ = extract_business_rules(use_live_gemini=False)
    return _RULES_CACHE


@app.get("/health")
def health() -> dict[str, Any]:
    return {"status": "ok", "service": "verimodern-shoptwin"}


@app.post("/api/demo/reset-bug")
def demo_reset_bug() -> dict[str, Any]:
    """Idempotently restore the seeded BANK_OFFER_03 (HDFC10) mismatch bug and hot-reload."""
    _APPROVED_DELTAS.clear()
    reset_info = reset_demo_bug()
    harness = run_differential_harness(_PLUGIN_CONFIG)
    graph = get_graph()
    return {
        "reset": reset_info,
        "parity_pct": harness["parity_pct"],
        "mismatch_count": harness["mismatches"],
        "graph": graph.model_dump(),
    }


@app.get("/api/plugins")
def get_plugins() -> PluginConfig:
    return _PLUGIN_CONFIG


@app.post("/api/plugins")
def update_plugins(config: PluginConfig) -> PluginConfig:
    global _PLUGIN_CONFIG
    _PLUGIN_CONFIG = config
    return _PLUGIN_CONFIG


@app.post("/api/checkout/dual-run")
def dual_run_checkout(
    payload: CheckoutPayload,
    background_tasks: BackgroundTasks,
) -> dict[str, Any]:
    """Execute legacy_engine and modern_engine concurrently, diff core fields, and return Parity Pill state."""
    global _LAST_TRACE_IDS
    result = run_single_dual(
        payload.model_dump(),
        plugin_config=_PLUGIN_CONFIG,
        test_id=f"LIVE-{payload.order_id or 'CART'}",
        persist=True,
        background_tasks=background_tasks,
    )
    _LAST_TRACE_IDS = [
        "SUBTOTAL_01",
        "COUPON_BBD20_02",
        "BANK_OFFER_03",
        "SUPERCOINS_07",
        "GST_SLAB_04",
        "SHIPPING_05",
        "COD_LIMIT_06",
        "ORDER_PERSIST_08",
    ]
    harness = run_differential_harness(_PLUGIN_CONFIG)
    return {
        "checkout": result.model_dump(),
        "parity_pct": harness["parity_pct"],
        "mismatch_count": harness["mismatches"],
        "plugins": _PLUGIN_CONFIG.model_dump(),
        "recent_invoices": INVOICE_DISPATCH_LOG[-5:],
    }


@app.post("/api/harness/run")
def run_harness() -> dict[str, Any]:
    """Run all 55 golden-master & adversarial payloads against both engines."""
    harness = run_differential_harness(_PLUGIN_CONFIG)
    results: list[ParityDiffResult] = harness["results"]
    for item in results:
        if item.test_id in _APPROVED_DELTAS:
            item.human_approved = True
    return {
        "total": harness["total"],
        "strict_matches": harness["strict_matches"],
        "intentional_deltas": harness["intentional_deltas"],
        "mismatches": harness["mismatches"],
        "parity_pct": harness["parity_pct"],
        "results": [r.model_dump() for r in results],
    }


@app.post("/api/benchmark/load-test")
def benchmark_load_test(req: LoadTestRequest) -> LoadTestResult:
    """Run live 1,000-order stress test across both legacy and modern engines."""
    return run_load_test(req.total_requests, _PLUGIN_CONFIG)


@app.get("/api/metrics")
def get_metrics() -> dict[str, Any]:
    """Compute live radon complexity, Maintainability Index, AST security findings, and parity."""
    static_m = compute_static_metrics()
    harness = run_differential_harness(_PLUGIN_CONFIG)
    rules = _get_rules()
    reviewed = sum(1 for r in rules if r.status in {"approved", "dead_code"})
    return {
        "static": static_m,
        "parity_pct": harness["parity_pct"],
        "mismatches": harness["mismatches"],
        "intentional_deltas": harness["intentional_deltas"],
        "total_tests": harness["total"],
        "rule_coverage_pct": round((reviewed / max(len(rules), 1)) * 100, 1),
        "approved_deltas": sorted(_APPROVED_DELTAS),
        "plugins": _PLUGIN_CONFIG.model_dump(),
    }


@app.post("/api/pipeline/extract-rules")
def pipeline_extract_rules(live: bool = False) -> dict[str, Any]:
    global _RULES_CACHE
    rules, source = extract_business_rules(use_live_gemini=live)
    _RULES_CACHE = rules
    return {"source": source, "rules": [r.model_dump() for r in rules]}


@app.post("/api/pipeline/approve-rules")
def pipeline_approve_rules(req: ApproveRulesRequest) -> dict[str, Any]:
    rules = _get_rules()
    by_id = {u.rule_id: u for u in req.updates}
    for r in rules:
        if r.rule_id in by_id:
            upd = by_id[r.rule_id]
            r.status = upd.status
            if upd.plain_english is not None:
                r.plain_english = upd.plain_english
            if upd.condition is not None:
                r.condition = upd.condition
            if upd.action is not None:
                r.action = upd.action
    return {"rules": [r.model_dump() for r in rules]}


@app.post("/api/pipeline/translate")
def pipeline_translate(live: bool = False) -> dict[str, Any]:
    mappings, source = generate_line_mappings(use_live_gemini=live)
    return {"source": source, "mappings": [m.model_dump() for m in mappings]}


@app.post("/api/pipeline/repair")
def pipeline_repair(req: RepairRequest) -> dict[str, Any]:
    """Repair the failing modern service via Gemini/patch, hot-reload, and re-run 55-test harness."""
    before = run_differential_harness(_PLUGIN_CONFIG)
    repair_info = repair_modern_service(
        rule_id=req.rule_id,
        failing_payload=req.failing_payload,
        field_diffs=[d.model_dump() for d in req.field_diffs],
        use_live_gemini=os.getenv("OFFLINE_DEMO_MODE", "false").lower() != "true",
    )
    after = run_differential_harness(_PLUGIN_CONFIG)
    return {
        "repair": repair_info,
        "before_parity_pct": before["parity_pct"],
        "after_parity_pct": after["parity_pct"],
        "before_mismatches": before["mismatches"],
        "after_mismatches": after["mismatches"],
        "graph": get_graph().model_dump(),
    }


@app.post("/api/audit/approve-delta")
def approve_delta(req: DeltaApprovalRequest) -> dict[str, Any]:
    if req.approved:
        _APPROVED_DELTAS.add(req.test_id)
    else:
        _APPROVED_DELTAS.discard(req.test_id)
    return {"approved_deltas": sorted(_APPROVED_DELTAS)}


@app.get("/api/graph", response_model=GraphPayload)
def get_graph() -> GraphPayload:
    """Build React Flow GraphPayload embedding live parity_status and exact source snippets."""
    harness = run_differential_harness(_PLUGIN_CONFIG)
    mappings, _ = generate_line_mappings(use_live_gemini=False)
    rules_by_id = {r.rule_id: r for r in _get_rules()}

    # Map rule_id -> first failing or intentional delta result
    failing_by_rule: dict[str, ParityDiffResult] = {}
    delta_by_rule: dict[str, ParityDiffResult] = {}
    for res in harness["results"]:
        if res.status == "mismatch":
            for fd in res.field_diffs:
                failing_by_rule.setdefault(fd.rule_id, res)
        elif res.status == "intentional_delta":
            for fd in res.field_diffs:
                delta_by_rule.setdefault(fd.rule_id, res)

    nodes: list[GraphNode] = []
    edges: list[GraphEdge] = []

    y_step = 115
    # Legacy + Modern mapped pairs
    for idx, m in enumerate(mappings):
        y = idx * y_step
        rule = rules_by_id.get(m.rule_id)
        fail_res = failing_by_rule.get(m.rule_id)
        delta_res = delta_by_rule.get(m.rule_id)

        if fail_res:
            p_status = "crimson"
            f_diff = next((d for d in fail_res.field_diffs if d.rule_id == m.rule_id), None)
            f_payload = fail_res.payload
        elif delta_res:
            p_status = "amber"
            f_diff = next((d for d in delta_res.field_diffs if d.rule_id == m.rule_id), None)
            f_payload = delta_res.payload
        else:
            p_status = "emerald"
            f_diff = None
            f_payload = None

        leg_snippet = read_numbered_lines(LEGACY_FILE, m.legacy_range[0], m.legacy_range[1])
        mod_path = BACKEND_DIR / m.modern_file
        mod_snippet = read_numbered_lines(mod_path, m.modern_range[0], m.modern_range[1])

        leg_id = f"leg-{m.rule_id}"
        mod_id = f"mod-{m.rule_id}"

        nodes.append(
            GraphNode(
                id=leg_id,
                position={"x": 40, "y": y},
                data=GraphNodeData(
                    label=rule.name if rule else m.rule_id,
                    side="legacy",
                    rule_id=m.rule_id,
                    file_path="legacy_engine/calculate_checkout.py",
                    function_name="calculate_checkout",
                    line_range=m.legacy_range,
                    parity_status=p_status,
                    summary=rule.plain_english if rule else "",
                    legacy_code_snippet=leg_snippet,
                    modern_code_snippet=mod_snippet,
                    failing_diff=f_diff,
                    failing_payload=f_payload,
                ),
            )
        )
        nodes.append(
            GraphNode(
                id=mod_id,
                position={"x": 470, "y": y},
                data=GraphNodeData(
                    label=m.modern_function,
                    side="modern",
                    rule_id=m.rule_id,
                    file_path=m.modern_file,
                    function_name=m.modern_function,
                    line_range=m.modern_range,
                    parity_status=p_status,
                    summary=rule.action if rule else "",
                    legacy_code_snippet=leg_snippet,
                    modern_code_snippet=mod_snippet,
                    failing_diff=f_diff,
                    failing_payload=f_payload,
                ),
            )
        )
        edges.append(
            GraphEdge(
                id=f"edge-{m.rule_id}",
                source=leg_id,
                target=mod_id,
                label=m.rule_id,
                rule_id=m.rule_id,
                animated=True,
                parity_status=p_status,
            )
        )

    # Dead code node
    dead_rule = rules_by_id.get("DEAD_PROMO_2019")
    if dead_rule:
        nodes.append(
            GraphNode(
                id="leg-DEAD_PROMO_2019",
                position={"x": 40, "y": len(mappings) * y_step},
                data=GraphNodeData(
                    label=dead_rule.name,
                    side="legacy",
                    rule_id="DEAD_PROMO_2019",
                    file_path="legacy_engine/calculate_checkout.py",
                    function_name="calculate_checkout",
                    line_range=(dead_rule.legacy_start_line, dead_rule.legacy_end_line),
                    parity_status="violet_dashed",
                    summary=dead_rule.plain_english,
                    legacy_code_snippet=read_numbered_lines(
                        LEGACY_FILE, dead_rule.legacy_start_line, dead_rule.legacy_end_line
                    ),
                    modern_code_snippet="# Pruned dead branch during modernization (BIG_BILLION_FLAG_2019 = False)",
                ),
            )
        )

    # Day-2 Plugin Nodes attached to modern column
    plugin_defs = [
        ("plugin-fraud", "AI Fraud Scorer", "modern_engine/plugins/fraud_scorer.py", "score_checkout_risk", "mod-ORDER_PERSIST_08", _PLUGIN_CONFIG.fraud_scorer_enabled),
        ("plugin-pii", "PII Redactor", "modern_engine/plugins/pii_redactor.py", "redact_customer_pii", "mod-ORDER_PERSIST_08", _PLUGIN_CONFIG.pii_redactor_enabled),
        ("plugin-invoice", "Async Invoice", "modern_engine/plugins/async_invoice.py", "dispatch_async_invoice", "mod-ORDER_PERSIST_08", _PLUGIN_CONFIG.async_invoice_enabled),
    ]
    for idx, (pid, plabel, pfile, pfn, target_mod, enabled) in enumerate(plugin_defs):
        nodes.append(
            GraphNode(
                id=pid,
                position={"x": 860, "y": 140 + idx * 145},
                data=GraphNodeData(
                    label=plabel,
                    side="plugin",
                    rule_id="DAY2_PLUGIN",
                    file_path=pfile,
                    function_name=pfn,
                    line_range=(1, 30),
                    parity_status="emerald" if enabled else "violet_dashed",
                    summary="Isolated Day-2 plugin; core checkout parity preserved.",
                    modern_code_snippet=read_numbered_lines(BACKEND_DIR / pfile, 1, 32),
                ),
            )
        )
        edges.append(
            GraphEdge(
                id=f"edge-{pid}",
                source=target_mod,
                target=pid,
                label="Day-2 Hook",
                rule_id="DAY2_PLUGIN",
                animated=enabled,
                parity_status="emerald" if enabled else "violet_dashed",
            )
        )

    return GraphPayload(
        nodes=nodes,
        edges=edges,
        parity_pct=harness["parity_pct"],
        mismatch_count=harness["mismatches"],
        active_trace_ids=_LAST_TRACE_IDS,
    )

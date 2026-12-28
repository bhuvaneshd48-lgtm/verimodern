export type RuleStatus = 'pending' | 'approved' | 'dead_code';
export type ParityStatus = 'strict_match' | 'intentional_delta' | 'mismatch';
export type GraphNodeStatus = 'emerald' | 'amber' | 'crimson' | 'violet_dashed';

export interface CartItemInput {
  sku: string;
  name: string;
  unit_price: number;
  qty: number;
  gst_slab?: string;
  image?: string;
}

export interface CheckoutPayload {
  order_id?: string;
  items: CartItemInput[];
  coupons: string[];
  use_supercoins: boolean;
  supercoins_balance: number;
  pincode: string;
  payment_method: 'UPI' | 'COD';
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  shipping_address: string;
  checkout_timestamp?: string;
}

export interface BusinessRule {
  rule_id: string;
  name: string;
  plain_english: string;
  condition: string;
  action: string;
  legacy_start_line: number;
  legacy_end_line: number;
  variables_used: string[];
  edge_cases: string[];
  confidence_score: number;
  status: RuleStatus;
}

export interface FieldDiff {
  field: string;
  legacy_val: unknown;
  modern_val: unknown;
  rule_id: string;
}

export interface ParityDiffResult {
  test_id: string;
  payload: Record<string, unknown>;
  legacy_output: Record<string, unknown>;
  modern_output: Record<string, unknown>;
  status: ParityStatus;
  field_diffs: FieldDiff[];
  legacy_latency_ms: number;
  modern_latency_ms: number;
  human_approved: boolean;
}

export interface PluginConfig {
  fraud_scorer_enabled: boolean;
  pii_redactor_enabled: boolean;
  async_invoice_enabled: boolean;
}

export interface LoadTestResult {
  total_requests: number;
  legacy_rps: number;
  modern_rps: number;
  legacy_p95_ms: number;
  modern_p95_ms: number;
  speedup_factor: number;
  parity_held_pct: number;
  sample_series: Array<{ metric: string; Legacy: number; Modern: number }>;
}

export interface GraphNodeData {
  label: string;
  side: 'legacy' | 'modern' | 'plugin';
  rule_id: string;
  file_path: string;
  function_name: string;
  line_range: [number, number];
  parity_status: GraphNodeStatus;
  summary: string;
  legacy_code_snippet: string;
  modern_code_snippet: string;
  failing_diff: FieldDiff | null;
  failing_payload: Record<string, unknown> | null;
}

export interface GraphNode {
  id: string;
  type: string;
  position: { x: number; y: number };
  data: GraphNodeData;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  label: string;
  rule_id: string;
  animated: boolean;
  parity_status: GraphNodeStatus;
}

export interface GraphPayload {
  nodes: GraphNode[];
  edges: GraphEdge[];
  parity_pct: number;
  mismatch_count: number;
  active_trace_ids: string[];
}

export interface MetricsResponse {
  static: {
    legacy: {
      file: string;
      loc: number;
      max_cyclomatic_complexity: number;
      avg_cyclomatic_complexity: number;
      maintainability_index: number;
      security: {
        bare_excepts: number;
        sqli_risks: number;
        global_mutations: number;
        total_findings: number;
      };
    };
    modern: {
      files: Array<{
        file: string;
        loc: number;
        max_cyclomatic_complexity: number;
        maintainability_index: number;
      }>;
      loc: number;
      max_cyclomatic_complexity: number;
      maintainability_index: number;
      security_findings: number;
    };
    complexity_reduction_pct: number;
  };
  parity_pct: number;
  mismatches: number;
  intentional_deltas: number;
  total_tests: number;
  rule_coverage_pct: number;
  approved_deltas: string[];
  plugins: PluginConfig;
}

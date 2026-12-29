import type {
  BusinessRule,
  CheckoutPayload,
  GraphPayload,
  LoadTestResult,
  MetricsResponse,
  ParityDiffResult,
  PluginConfig,
  UploadModernizeResult,
} from './types';

const API_BASE =
  (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '') ||
  (typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1')
    ? 'http://localhost:8000'
    : '');

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    ...init,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`HTTP ${res.status}: ${text}`);
  }
  return (await res.json()) as T;
}

export async function dualRunCheckout(payload: CheckoutPayload): Promise<{
  checkout: ParityDiffResult;
  parity_pct: number;
  mismatch_count: number;
  plugins: PluginConfig;
  recent_invoices: Array<Record<string, unknown>>;
}> {
  return requestJson('/api/checkout/dual-run', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function fetchGraph(): Promise<GraphPayload> {
  return requestJson('/api/graph');
}

export async function fetchMetrics(): Promise<MetricsResponse> {
  return requestJson('/api/metrics');
}

export async function runHarness(): Promise<{
  total: number;
  strict_matches: number;
  intentional_deltas: number;
  mismatches: number;
  parity_pct: number;
  results: ParityDiffResult[];
}> {
  return requestJson('/api/harness/run', { method: 'POST' });
}

export async function extractRules(live = false): Promise<{
  source: string;
  rules: BusinessRule[];
}> {
  return requestJson(`/api/pipeline/extract-rules?live=${live}`, { method: 'POST' });
}

export async function approveRules(
  updates: Array<{
    rule_id: string;
    status: BusinessRule['status'];
    plain_english?: string;
    condition?: string;
    action?: string;
  }>
): Promise<{ rules: BusinessRule[] }> {
  return requestJson('/api/pipeline/approve-rules', {
    method: 'POST',
    body: JSON.stringify({ updates }),
  });
}

export async function translateMappings(live = false): Promise<{ source: string }> {
  return requestJson(`/api/pipeline/translate?live=${live}`, { method: 'POST' });
}

export async function repairNodeWithGemini(req: {
  rule_id: string;
  failing_payload?: Record<string, unknown> | null;
  field_diffs?: unknown[];
}): Promise<{
  repair: {
    rule_id: string;
    source: string;
    patched_file: string;
    patched_code: string;
    steps: string[];
  };
  before_parity_pct: number;
  after_parity_pct: number;
  before_mismatches: number;
  after_mismatches: number;
  graph: GraphPayload;
}> {
  return requestJson('/api/pipeline/repair', {
    method: 'POST',
    body: JSON.stringify(req),
  });
}

export async function updatePlugins(config: PluginConfig): Promise<PluginConfig> {
  return requestJson('/api/plugins', {
    method: 'POST',
    body: JSON.stringify(config),
  });
}

export async function runLoadTest(totalRequests = 1000): Promise<LoadTestResult> {
  return requestJson('/api/benchmark/load-test', {
    method: 'POST',
    body: JSON.stringify({ total_requests: totalRequests }),
  });
}

export async function approveDelta(testId: string, approved: boolean): Promise<{ approved_deltas: string[] }> {
  return requestJson('/api/audit/approve-delta', {
    method: 'POST',
    body: JSON.stringify({ test_id: testId, approved }),
  });
}

export async function resetDemoBug(): Promise<{
  reset: {
    rule_id: string;
    coupon_code: string;
    reset_file: string;
    status: string;
  };
  parity_pct: number;
  mismatch_count: number;
  graph: GraphPayload;
}> {
  return requestJson('/api/demo/reset-bug', {
    method: 'POST',
  });
}

export async function uploadAndModernize(
  file: File
): Promise<UploadModernizeResult> {
  const formData = new FormData();
  formData.append('file', file);
  const res = await fetch(`${API_BASE}/api/upload-modernize`, {
    method: 'POST',
    body: formData,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`HTTP ${res.status}: ${text}`);
  }
  return (await res.json()) as UploadModernizeResult;
}

export interface ConnectUrlResponse {
  mode: 'github_source' | 'website_audit';
  source_url: string;
  filename?: string;
  upload_result?: UploadModernizeResult;
  audit?: {
    status_code: number;
    latency_ms: number;
    title: string;
    size_kb: number;
    forms_count: number;
    inputs_count: number;
    scripts_count: number;
    missing_security_headers: string[];
    content_type: string;
    honest_note: string;
  };
}

export async function connectLegacyUrl(url: string): Promise<ConnectUrlResponse> {
  return requestJson<ConnectUrlResponse>('/api/connect-url', {
    method: 'POST',
    body: JSON.stringify({ url }),
  });
}

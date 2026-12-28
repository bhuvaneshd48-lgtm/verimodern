export type ModuleStatus =
  | 'VERIFIED'
  | 'VERIFIED_AFTER_REPAIR'
  | 'MANUAL_STUB_REQUIRED'
  | 'NEEDS_REVIEW';

export type FunctionStatus =
  | 'Verified'
  | 'Auto-Fixed'
  | 'Manual Stub Required'
  | 'Needs Review';

export type WorkspaceCanvasTab = 'split' | 'graph' | 'security';
export type CSourceMode = 'original' | 'scrubbed';
export type PythonPassMode = 'pass1' | 'repaired' | 'diff';
export type RightInspectorTab = 'overview' | 'playground' | 'trust';

export interface ScrubbedSecret {
  identifier: string;
  placeholder: string;
  line: number;
  reason: string;
  raw_value?: string;
}

export interface LineMapEntry {
  py_lines: [number, number];
  c_lines: [number, number];
}

export interface SideEffectEntry {
  call: string;
  line: number;
  category: string;
}

export interface Counterexample {
  attempt_failed: number;
  inputs: Record<string, number | string>;
  c_output: string;
  python_output_before_repair: string;
  python_output_after_repair: string;
  diagnosis: string;
}

export interface FunctionParameter {
  name: string;
  type: 'int' | 'long' | 'double' | 'float';
  defaultValue: string;
}

export interface VerificationManifest {
  manifest_version: string;
  module: string;
  verification_mode: string;
  status: string;
  repair_attempts_used: number;
  end_to_end_latency_ms: number;
  gcov_c_branch_coverage_pct: number;
  artifacts_sha256: {
    original_c_source: string;
    verified_python3: string;
    test_vectors_json: string;
    gcov_summary: string;
  };
  signature: {
    algorithm: string;
    trusted_key_id: string;
    signature_b64: string;
  };
}

export interface VerifiedFunction {
  name: string;
  status: FunctionStatus;
  c_line_range: [number, number];
  side_effects: SideEffectEntry[];
  pass_count: number;
  total_tests: number;
  gcov_pct: number;
  latency_ms: number;
  repair_attempts: number;
  c_code: string;
  python_code: string;
  optimized_code: string | null;
  optimization_verified: boolean;
  optimization_notes: string[];
  line_map: LineMapEntry[];
  counterexample: Counterexample | null;
  parameters?: FunctionParameter[];
}

export interface VerifiedModule {
  module: string;
  status: ModuleStatus;
  c_code: string;
  scrubbed_c?: string;
  python_code: string;
  optimized_code: string | null;
  optimization_verified: boolean;
  optimization_notes: string[];
  scrubbed_secrets: ScrubbedSecret[];
  line_map: LineMapEntry[];
  pass_count: number;
  total_tests: number;
  gcov_pct: number;
  latency_ms: number;
  repair_attempts: number;
  counterexample: Counterexample | null;
  functions: VerifiedFunction[];
  manifest: VerificationManifest | null;
}

export interface MockApiResponse {
  schema_version: string;
  mode: string;
  modules: Record<string, VerifiedModule>;
}

export interface CustomRunResult {
  c_output: string;
  python_output: string;
  matched: boolean;
  comparison_mode: 'math.isclose()' | 'exact ==';
  latency_ms: number;
  source: 'live' | 'local_demo';
}

export interface OptimizeResult {
  optimized_code: string | null;
  optimization_verified: boolean;
  optimization_notes: string[];
  pass_count: number;
  total_tests: number;
  source: 'live' | 'local_demo';
}

export interface VerifyManifestResult {
  valid: boolean;
  trusted_key_id: string;
  reason: string;
  source: 'live' | 'local_demo';
}

export type VerificationPhase =
  | 'idle'
  | 'running_pass1'
  | 'counterexample_caught'
  | 'patching'
  | 'verifying_patch'
  | 'verified'
  | 'stub_blocked'
  | 'needs_review';

export interface TestClusterMeta {
  index: number;
  name: string;
  subtitle: string;
  angleRad: number;
  cLineRange: [number, number];
  pyLineRange: [number, number];
}

export interface TestGraphNode {
  id: number;
  clusterIndex: number;
  clusterName: string;
  inputSummary: string;
  cOutput: string;
  pyPass1Output: string;
  pyRepairedOutput: string;
  failsInPass1: boolean;
  failsUpToAttempt: number;
  isStubNode?: boolean;
  isPrimaryCounterexample: boolean;
  cLine: number;
  pyLine: number;
  /** Normalized radial offsets relative to cluster anchor */
  localAngle: number;
  localRadius: number;
  /** Sweep activation order (0..1) */
  orderNorm: number;
}

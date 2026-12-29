import React from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import {
  Activity,
  ShieldCheck,
  Sliders,
  Play,
  Loader2,
  ArrowRight,
  Cpu,
  CheckCircle2,
  AlertTriangle,
  Workflow,
} from 'lucide-react';
import type {
  LoadTestResult,
  MetricsResponse,
  ParityDiffResult,
  PluginConfig,
} from '../types';

interface MetricsDashboardProps {
  metrics: MetricsResponse | null;
  loadTest: LoadTestResult | null;
  isLoadTesting: boolean;
  onRunLoadTest: () => Promise<void>;
  onInspectMismatch?: () => void;
  plugins: PluginConfig;
  onTogglePlugin: (key: keyof PluginConfig) => Promise<void>;
  deltas: ParityDiffResult[];
  onApproveDelta: (testId: string, approved: boolean) => Promise<void>;
}

const ONE_BILLION_YR = 1_000_000_000;
const FLEET_VCPU_HR_USD = 0.09; // Containerized vCPU + managed DB I/O per vCPU-hr

const MIGRATED_RULES = [
  'Pricing',
  'Festive Coupon',
  'Bank Offer',
  'GST Slabs',
  'Shipping',
  'COD Gate',
  'SuperCoins',
  'Persistence',
];

function formatAnnualUsd(val: number): string {
  return `$${Math.round(val).toLocaleString('en-US')} / yr`;
}

export const MetricsDashboard: React.FC<MetricsDashboardProps> = ({
  metrics,
  loadTest,
  isLoadTesting,
  onRunLoadTest,
  onInspectMismatch,
  plugins,
  onTogglePlugin,
  deltas,
  onApproveDelta,
}) => {
  void onInspectMismatch;
  const leg = metrics?.static.legacy;
  const mod = metrics?.static.modern;

  // Live completion times derived strictly from backend RPS
  const legacySec =
    loadTest && loadTest.legacy_rps > 0
      ? loadTest.total_requests / loadTest.legacy_rps
      : null;
  const modernSec =
    loadTest && loadTest.modern_rps > 0
      ? loadTest.total_requests / loadTest.modern_rps
      : null;
  const maxSec =
    legacySec !== null && modernSec !== null
      ? Math.max(legacySec, modernSec, 0.001)
      : 1;
  const legacyBarPct =
    legacySec !== null ? Math.max(12, Math.round((legacySec / maxSec) * 100)) : 0;
  const modernBarPct =
    modernSec !== null ? Math.max(12, Math.round((modernSec / maxSec) * 100)) : 0;

  // Annualized Enterprise Fleet Cost (1B checkouts/yr) scaled inversely with live throughput (req/s)
  const legacyAnnualCost =
    loadTest && loadTest.legacy_rps > 0
      ? (ONE_BILLION_YR / loadTest.legacy_rps) * (FLEET_VCPU_HR_USD / 3600)
      : null;
  const modernAnnualCost =
    loadTest && loadTest.modern_rps > 0
      ? (ONE_BILLION_YR / loadTest.modern_rps) * (FLEET_VCPU_HR_USD / 3600)
      : null;
  const costDeltaPct =
    loadTest && loadTest.legacy_rps > 0 && loadTest.modern_rps > 0
      ? (loadTest.legacy_rps / loadTest.modern_rps - 1) * 100
      : null;

  const isRaceParity100 = loadTest ? loadTest.parity_held_pct === 100 : false;

  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-6">
      <div className="max-w-[1240px] mx-auto space-y-5">
        {/* 1. LIVE DUAL-ENGINE 1,000-ORDER RACE */}
        <section className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-md p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="font-mono text-[10.5px] uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-[var(--cobalt)]" />
                <span>Live Dual-Engine Benchmark</span>
              </div>
              <h2 className="text-[16px] font-semibold text-[var(--text-primary)] mt-0.5">
                Live Dual-Engine 1,000-Order Race
              </h2>
            </div>

            <div className="flex items-center gap-3">
              {loadTest && !isLoadTesting && (
                <div className="flex items-center gap-2 font-mono text-[11px]">
                  <span
                    className="px-2.5 py-1 rounded border font-semibold tabular-nums"
                    style={{
                      color:
                        loadTest.speedup_factor >= 1
                          ? 'var(--cobalt)'
                          : 'var(--amber)',
                      borderColor:
                        loadTest.speedup_factor >= 1
                          ? 'var(--cobalt-border)'
                          : 'var(--amber-border)',
                      backgroundColor:
                        loadTest.speedup_factor >= 1
                          ? 'var(--cobalt-soft)'
                          : 'var(--amber-soft)',
                    }}
                  >
                    {loadTest.speedup_factor.toFixed(2)}×{' '}
                    {loadTest.speedup_factor >= 1 ? 'faster' : 'slower'}
                  </span>
                  {isRaceParity100 ? (
                    <span className="px-2.5 py-1 rounded border border-[var(--emerald-border)] bg-[var(--emerald-soft)] text-[var(--emerald)] inline-flex items-center gap-1.5 tabular-nums">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      100% Parity Verified
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={onInspectMismatch}
                      className="px-2.5 py-1 rounded border border-[var(--crimson-border)] bg-[var(--crimson-soft)] text-[var(--crimson)] inline-flex items-center gap-1.5 tabular-nums hover:opacity-90 transition-opacity"
                    >
                      <AlertTriangle className="w-3.5 h-3.5" />
                      {loadTest.parity_held_pct.toFixed(0)}% Parity · Repair in Diff Graph
                    </button>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={onRunLoadTest}
                disabled={isLoadTesting}
                className="h-9 px-4 rounded-md bg-[var(--btn-primary-bg)] hover:bg-[var(--btn-primary-hover)] text-[var(--btn-primary-text)] text-[12px] font-medium inline-flex items-center gap-2 disabled:opacity-60 transition-colors"
              >
                {isLoadTesting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Play className="w-3.5 h-3.5 fill-current" />
                )}
                <span>
                  {isLoadTesting
                    ? 'Streaming 1,000 Orders…'
                    : 'Run 1,000-Order Stress Test'}
                </span>
              </button>
            </div>
          </div>

          {/* 2 Horizontal Race Lanes */}
          <div className="space-y-3 pt-1">
            {/* Lane 1: ShopLegacy v1 */}
            <div className="rounded-md border border-[var(--border)] bg-[var(--bg-canvas)] p-3.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[var(--amber)]" />
                  <span className="text-[12.5px] font-semibold text-[var(--text-primary)]">
                    ShopLegacy v1 · Blocking Monolith
                  </span>
                </div>
                <div className="font-mono tabular-nums text-[11.5px] text-[var(--text-secondary)] flex items-center gap-4">
                  <span>
                    Throughput:{' '}
                    <strong className="text-[var(--text-primary)]">
                      {loadTest ? `${loadTest.legacy_rps.toFixed(1)} req/s` : '—'}
                    </strong>
                  </span>
                  <span>
                    p95:{' '}
                    <strong className="text-[var(--text-primary)]">
                      {loadTest ? `${loadTest.legacy_p95_ms.toFixed(2)} ms` : '—'}
                    </strong>
                  </span>
                  <span>
                    Time:{' '}
                    <strong className="text-[var(--amber)]">
                      {legacySec !== null ? `${legacySec.toFixed(2)}s` : '—'}
                    </strong>
                  </span>
                </div>
              </div>

              <div className="relative h-5 rounded border border-[var(--border)] bg-[var(--bg-elevated)] overflow-hidden">
                {isLoadTesting ? (
                  <>
                    <div
                      className="h-full w-1/3 rounded-sm animate-packet-slide"
                      style={{
                        background:
                          'linear-gradient(90deg, transparent, var(--amber), transparent)',
                        opacity: 0.65,
                      }}
                    />
                    <span className="absolute left-24 top-1.5 w-2 h-2 rounded-full bg-[var(--amber)] animate-packet-slide-delay-1" />
                  </>
                ) : (
                  <div
                    className="h-full rounded-sm transition-all duration-500 flex items-center justify-end pr-2"
                    style={{
                      width: `${legacyBarPct}%`,
                      backgroundColor: 'var(--amber)',
                      opacity: legacyBarPct > 0 ? 0.78 : 0,
                    }}
                  >
                    {legacySec !== null && (
                      <span className="font-mono tabular-nums text-[9.5px] font-semibold text-white">
                        {legacySec.toFixed(2)}s
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Lane 2: ShopModern v2 */}
            <div className="rounded-md border border-[var(--border)] bg-[var(--bg-canvas)] p-3.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[var(--emerald)]" />
                  <span className="text-[12.5px] font-semibold text-[var(--text-primary)]">
                    ShopModern v2 · Async Modular
                  </span>
                </div>
                <div className="font-mono tabular-nums text-[11.5px] text-[var(--text-secondary)] flex items-center gap-4">
                  <span>
                    Throughput:{' '}
                    <strong className="text-[var(--emerald)]">
                      {loadTest ? `${loadTest.modern_rps.toFixed(1)} req/s` : '—'}
                    </strong>
                  </span>
                  <span>
                    p95:{' '}
                    <strong className="text-[var(--emerald)]">
                      {loadTest ? `${loadTest.modern_p95_ms.toFixed(2)} ms` : '—'}
                    </strong>
                  </span>
                  <span>
                    Time:{' '}
                    <strong className="text-[var(--emerald)]">
                      {modernSec !== null ? `${modernSec.toFixed(2)}s` : '—'}
                    </strong>
                  </span>
                </div>
              </div>

              <div className="relative h-5 rounded border border-[var(--border)] bg-[var(--bg-elevated)] overflow-hidden">
                {isLoadTesting ? (
                  <>
                    <div
                      className="h-full w-1/3 rounded-sm animate-packet-slide-fast"
                      style={{
                        background:
                          'linear-gradient(90deg, transparent, var(--emerald), transparent)',
                        opacity: 0.85,
                      }}
                    />
                    <span className="absolute left-12 top-1.5 w-2 h-2 rounded-full bg-[var(--emerald)] animate-packet-slide-fast" />
                    <span className="absolute left-28 top-1.5 w-2 h-2 rounded-full bg-[var(--emerald)] animate-packet-slide-delay-1" />
                  </>
                ) : (
                  <div
                    className="h-full rounded-sm transition-all duration-500 flex items-center justify-end pr-2"
                    style={{
                      width: `${modernBarPct}%`,
                      backgroundColor: 'var(--emerald)',
                      opacity: modernBarPct > 0 ? 0.9 : 0,
                    }}
                  >
                    {modernSec !== null && (
                      <span className="font-mono tabular-nums text-[9.5px] font-semibold text-white">
                        {modernSec.toFixed(2)}s
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* 2. EFFICIENCY & COMPUTE COST COMPARISON + BUSINESS PROCESS MIGRATION MAP */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Efficiency & Compute Cost Comparison */}
          <section className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-md p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="font-mono text-[10.5px] uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
                  <Cpu className="w-3.5 h-3.5 text-[var(--emerald)]" />
                  <span>Efficiency &amp; Compute Cost Comparison</span>
                </div>
                <h3 className="text-[14.5px] font-semibold text-[var(--text-primary)] mt-0.5">
                  Annualized Enterprise Fleet Cost (1B checkouts/yr)
                </h3>
              </div>
              {costDeltaPct !== null && (
                <span
                  className="font-mono tabular-nums text-[11px] font-semibold px-2 py-0.5 rounded border whitespace-nowrap"
                  style={{
                    color: costDeltaPct <= 0 ? 'var(--emerald)' : 'var(--amber)',
                    borderColor:
                      costDeltaPct <= 0
                        ? 'var(--emerald-border)'
                        : 'var(--amber-border)',
                    backgroundColor:
                      costDeltaPct <= 0
                        ? 'var(--emerald-soft)'
                        : 'var(--amber-soft)',
                  }}
                >
                  {costDeltaPct > 0 ? '+' : ''}
                  {costDeltaPct.toFixed(1)}% compute cost
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 font-mono">
              <div className="p-3 rounded border border-[var(--border)] bg-[var(--bg-canvas)]">
                <div className="text-[10px] uppercase text-[var(--text-muted)]">
                  Legacy Annual Est.
                </div>
                <div className="text-[19px] font-semibold text-[var(--text-primary)] tabular-nums mt-0.5 whitespace-nowrap">
                  {legacyAnnualCost !== null
                    ? formatAnnualUsd(legacyAnnualCost)
                    : '—'}
                </div>
                <div className="text-[10px] text-[var(--text-secondary)] mt-0.5">
                  {loadTest
                    ? `p95: ${loadTest.legacy_p95_ms.toFixed(2)} ms · ${loadTest.legacy_rps.toFixed(0)} req/s`
                    : 'Run 1K test to compute'}
                </div>
              </div>

              <div className="p-3 rounded border border-[var(--emerald-border)] bg-[var(--emerald-soft)]">
                <div className="text-[10px] uppercase text-[var(--emerald)]">
                  Modern Annual Est.
                </div>
                <div className="text-[19px] font-semibold text-[var(--emerald)] tabular-nums mt-0.5 whitespace-nowrap">
                  {modernAnnualCost !== null
                    ? formatAnnualUsd(modernAnnualCost)
                    : '—'}
                </div>
                <div className="text-[10px] text-[var(--text-secondary)] mt-0.5">
                  {loadTest
                    ? `p95: ${loadTest.modern_p95_ms.toFixed(2)} ms · ${loadTest.modern_rps.toFixed(0)} req/s`
                    : 'Run 1K test to compute'}
                </div>
              </div>
            </div>

            {/* Live Radon & Security Row */}
            <div className="grid grid-cols-3 gap-2.5 pt-1 font-mono">
              <div className="p-2.5 rounded border border-[var(--border)] bg-[var(--bg-canvas)]">
                <div className="text-[9.5px] uppercase text-[var(--text-muted)]">
                  Radon CC
                </div>
                <div className="text-[13.5px] font-semibold text-[var(--text-primary)] tabular-nums mt-0.5">
                  {leg && mod
                    ? `${leg.max_cyclomatic_complexity} → ${mod.max_cyclomatic_complexity}`
                    : '—'}
                </div>
              </div>
              <div className="p-2.5 rounded border border-[var(--border)] bg-[var(--bg-canvas)]">
                <div className="text-[9.5px] uppercase text-[var(--text-muted)]">
                  Maint. Index
                </div>
                <div className="text-[13.5px] font-semibold text-[var(--emerald)] tabular-nums mt-0.5">
                  {leg && mod
                    ? `${leg.maintainability_index.toFixed(0)} → ${mod.maintainability_index.toFixed(0)}`
                    : '—'}
                </div>
              </div>
              <div className="p-2.5 rounded border border-[var(--border)] bg-[var(--bg-canvas)]">
                <div className="text-[9.5px] uppercase text-[var(--text-muted)]">
                  Security Flaws
                </div>
                <div className="text-[13.5px] font-semibold text-[var(--text-primary)] tabular-nums mt-0.5">
                  {leg && mod
                    ? `${leg.security.total_findings} → ${mod.security_findings}`
                    : '—'}
                </div>
              </div>
            </div>

            <div className="text-[10.5px] font-mono text-[var(--text-muted)] leading-snug">
              Formula: (1B checkouts ÷ measured req/s) × ($0.09/vCPU-hr cloud +
              DB I/O) · Delta = ((legacy_rps / modern_rps) - 1) × 100.
            </div>
          </section>

          {/* Business Process Migration Map */}
          <section className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-md p-5 flex flex-col justify-between gap-4">
            <div>
              <div className="font-mono text-[10.5px] uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
                <Workflow className="w-3.5 h-3.5 text-[var(--cobalt)]" />
                <span>Business Process Migration Map</span>
              </div>
              <h3 className="text-[14.5px] font-semibold text-[var(--text-primary)] mt-0.5">
                8 Migrated Rules → 3 Modular Day-2 Plugins
              </h3>
              <p className="text-[11.5px] text-[var(--text-secondary)] mt-1">
                VeriModern migrates complete checkout workflows end-to-end, not
                isolated lines of code.
              </p>
            </div>

            {/* 8 Migrated Business Rules Pipeline */}
            <div className="space-y-2">
              <div className="font-mono text-[9.5px] uppercase tracking-wider text-[var(--text-muted)]">
                Core Verified Checkout Pipeline (Parity Locked)
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {MIGRATED_RULES.map((rule, idx) => (
                  <React.Fragment key={rule}>
                    <span className="px-2.5 py-1 rounded border border-[var(--emerald-border)] bg-[var(--emerald-soft)] text-[var(--emerald)] font-mono text-[10.5px] font-medium whitespace-nowrap">
                      {rule}
                    </span>
                    {idx < MIGRATED_RULES.length - 1 && (
                      <ArrowRight className="w-3 h-3 text-[var(--text-muted)] shrink-0" />
                    )}
                  </React.Fragment>
                ))}
              </div>
            </div>

            {/* Leading Into 3 Day-2 Plugins */}
            <div className="pt-3 border-t border-[var(--border)] space-y-2">
              <div className="font-mono text-[9.5px] uppercase tracking-wider text-[var(--text-muted)]">
                Extensible Day-2 Hooks
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { key: 'fraud_scorer_enabled', label: 'AI Fraud Scorer' },
                    { key: 'pii_redactor_enabled', label: 'PII Redactor' },
                    { key: 'async_invoice_enabled', label: 'Async Invoice' },
                  ] as const
                ).map((p) => {
                  const active = plugins[p.key];
                  return (
                    <button
                      key={p.key}
                      type="button"
                      onClick={() => onTogglePlugin(p.key)}
                      className={`px-2.5 py-2 rounded border font-mono text-[10.5px] font-medium flex items-center justify-between gap-1.5 transition-colors ${
                        active
                          ? 'border-[var(--cobalt-border)] bg-[var(--cobalt-soft)] text-[var(--cobalt)]'
                          : 'border-[var(--border)] bg-[var(--bg-canvas)] text-[var(--text-muted)]'
                      }`}
                    >
                      <span className="truncate">{p.label}</span>
                      <span className="text-[9px] shrink-0">
                        {active ? 'ON' : 'OFF'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        </div>

        {/* 3. RECHARTS LATENCY/THROUGHPUT CHARTS + DAY-2 PLUGINS SWITCHBOARD */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Recharts BarChart */}
          <div className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-md p-5 space-y-4">
            <div>
              <div className="font-mono text-[10.5px] uppercase text-[var(--text-muted)]">
                Telemetry Charts
              </div>
              <h3 className="text-[14.5px] font-semibold text-[var(--text-primary)]">
                Measured RPS &amp; p95 Latency
              </h3>
            </div>

            <div className="h-[220px] w-full">
              {loadTest ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={loadTest.sample_series}
                    layout="vertical"
                    margin={{ left: 20, right: 20 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis
                      type="number"
                      tick={{ fontSize: 11, fontFamily: 'JetBrains Mono' }}
                    />
                    <YAxis
                      dataKey="metric"
                      type="category"
                      width={120}
                      tick={{ fontSize: 11 }}
                    />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="Legacy" fill="#94A3B8" radius={[0, 3, 3, 0]} />
                    <Bar dataKey="Modern" fill="#059669" radius={[0, 3, 3, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center border border-dashed border-[var(--border)] rounded bg-[var(--bg-canvas)] text-[12px] text-[var(--text-secondary)]">
                  Click <strong>Run 1,000-Order Stress Test</strong> above to
                  populate live charts.
                </div>
              )}
            </div>
          </div>

          {/* Day-2 Modern Plugins Switchboard */}
          <div className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-md p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="font-mono text-[10.5px] uppercase text-[var(--text-muted)] flex items-center gap-1.5">
                  <Sliders className="w-3.5 h-3.5 text-[var(--cobalt)]" />
                  <span>Day-2 Modern Plugins</span>
                </div>
                <h3 className="text-[14.5px] font-semibold text-[var(--text-primary)]">
                  Isolated Extensibility Hooks
                </h3>
              </div>
              <span className="font-mono text-[10px] px-2 py-1 rounded border border-[var(--emerald-border)] bg-[var(--emerald-soft)] text-[var(--emerald)] flex items-center gap-1 whitespace-nowrap">
                <ShieldCheck className="w-3.5 h-3.5" />
                Parity Locked
              </span>
            </div>

            <div className="divide-y divide-[var(--border)] border border-[var(--border)] rounded-md">
              {(
                [
                  {
                    key: 'fraud_scorer_enabled',
                    title: 'AI Coupon-Abuse & Fraud Scorer',
                    desc: 'Scores stacked coupon & high-value COD anomalies (0–100 risk).',
                  },
                  {
                    key: 'pii_redactor_enabled',
                    title: 'PII Redaction Middleware',
                    desc: 'Masks phone, email, and street address in logs & audit payloads.',
                  },
                  {
                    key: 'async_invoice_enabled',
                    title: 'Async Invoice & Webhook Dispatcher',
                    desc: 'Dispatches invoice receipts via FastAPI BackgroundTasks with zero latency.',
                  },
                ] as const
              ).map((item) => {
                const enabled = plugins[item.key];
                return (
                  <div
                    key={item.key}
                    className="p-3.5 flex items-center justify-between gap-4"
                  >
                    <div>
                      <div className="text-[13px] font-medium text-[var(--text-primary)]">
                        {item.title}
                      </div>
                      <div className="text-[11.5px] text-[var(--text-secondary)]">
                        {item.desc}
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={enabled}
                      onClick={() => onTogglePlugin(item.key)}
                      className={`px-3 py-1 rounded-md font-mono text-[11px] border transition-colors ${
                        enabled
                          ? 'bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] border-[var(--btn-primary-bg)]'
                          : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border)]'
                      }`}
                    >
                      {enabled ? 'ON' : 'OFF'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* 4. Intentional Delta Human Sign-Off */}
        <div className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-md p-5 space-y-3">
          <div className="font-mono text-[10.5px] uppercase text-[var(--text-muted)]">
            Intentional Delta Human Sign-Off
          </div>
          {deltas.length === 0 ? (
            <p className="text-[12.5px] text-[var(--text-secondary)]">
              No intentional deltas detected in the current run.
            </p>
          ) : (
            <div className="divide-y divide-[var(--border)] border border-[var(--border)] rounded-md">
              {deltas.slice(0, 6).map((d) => (
                <div
                  key={d.test_id}
                  className="px-4 py-2.5 flex items-center justify-between gap-4 text-[12px]"
                >
                  <div className="space-y-0.5">
                    <span className="font-mono text-[10.5px] px-1.5 py-0.5 rounded bg-[var(--amber-soft)] text-[var(--amber)] border border-[var(--amber-border)]">
                      {d.test_id}
                    </span>
                    <span className="ml-2 text-[var(--text-primary)]">
                      {d.field_diffs
                        .map(
                          (f) => `${f.field}: ${f.legacy_val} → ${f.modern_val}`
                        )
                        .join(', ')}
                    </span>
                  </div>
                  <label className="flex items-center gap-2 font-mono text-[11px] text-[var(--text-secondary)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={d.human_approved}
                      onChange={(e) =>
                        onApproveDelta(d.test_id, e.target.checked)
                      }
                    />
                    <span>Approve Delta</span>
                  </label>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

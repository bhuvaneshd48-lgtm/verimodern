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
import { Activity, ShieldCheck, Sliders, Play } from 'lucide-react';
import type { LoadTestResult, MetricsResponse, ParityDiffResult, PluginConfig } from '../types';

interface MetricsDashboardProps {
  metrics: MetricsResponse | null;
  loadTest: LoadTestResult | null;
  isLoadTesting: boolean;
  onRunLoadTest: () => Promise<void>;
  plugins: PluginConfig;
  onTogglePlugin: (key: keyof PluginConfig) => Promise<void>;
  deltas: ParityDiffResult[];
  onApproveDelta: (testId: string, approved: boolean) => Promise<void>;
}

export const MetricsDashboard: React.FC<MetricsDashboardProps> = ({
  metrics,
  loadTest,
  isLoadTesting,
  onRunLoadTest,
  plugins,
  onTogglePlugin,
  deltas,
  onApproveDelta,
}) => {
  const leg = metrics?.static.legacy;
  const mod = metrics?.static.modern;

  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-6">
      <div className="max-w-[1220px] mx-auto space-y-5">
        {/* Top Row — 4 KPI Stat Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-[#FFFFFF] border border-[#E4E4E0] rounded-md p-4">
            <div className="font-mono text-[11px] text-[#52525B] uppercase">Output Parity</div>
            <div className="font-mono text-[26px] font-semibold text-[#047857] mt-1 tabular-nums">
              {metrics ? `${metrics.parity_pct.toFixed(1)}%` : '—'}
            </div>
            <div className="text-[11.5px] text-[#52525B] mt-1">
              {metrics ? `${metrics.mismatches} active drift(s)` : 'Computing live…'}
            </div>
          </div>

          <div className="bg-[#FFFFFF] border border-[#E4E4E0] rounded-md p-4">
            <div className="font-mono text-[11px] text-[#52525B] uppercase">Cyclomatic Complexity</div>
            <div className="font-mono text-[26px] font-semibold text-[#111111] mt-1 tabular-nums">
              {leg && mod ? `${leg.max_cyclomatic_complexity} → ${mod.max_cyclomatic_complexity}` : '—'}
            </div>
            <div className="text-[11.5px] text-[#047857] mt-1 font-mono">
              {metrics ? `-${metrics.static.complexity_reduction_pct}% via radon AST` : ''}
            </div>
          </div>

          <div className="bg-[#FFFFFF] border border-[#E4E4E0] rounded-md p-4">
            <div className="font-mono text-[11px] text-[#52525B] uppercase">Security Findings</div>
            <div className="font-mono text-[26px] font-semibold text-[#111111] mt-1 tabular-nums">
              {leg && mod ? `${leg.security.total_findings} → ${mod.security_findings}` : '—'}
            </div>
            <div className="text-[11.5px] text-[#52525B] mt-1">
              SQLi f-strings & bare excepts
            </div>
          </div>

          <div className="bg-[#FFFFFF] border border-[#E4E4E0] rounded-md p-4">
            <div className="font-mono text-[11px] text-[#52525B] uppercase">Rule Coverage</div>
            <div className="font-mono text-[26px] font-semibold text-[#111111] mt-1 tabular-nums">
              {metrics ? `${metrics.rule_coverage_pct.toFixed(0)}%` : '—'}
            </div>
            <div className="text-[11.5px] text-[#52525B] mt-1">
              {metrics ? `${metrics.total_tests} adversarial vectors` : ''}
            </div>
          </div>
        </div>

        {/* Middle Row — 2-Column Bento */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* 1,000-Order Live Load Test Console */}
          <div className="bg-[#FFFFFF] border border-[#E4E4E0] rounded-md p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="font-mono text-[11px] uppercase text-[#52525B] flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5 text-[#1D4ED8]" />
                  <span>1,000-Order Stress Test</span>
                </div>
                <h3 className="text-[15px] font-semibold text-[#111111]">
                  Live Throughput & p95 Latency
                </h3>
              </div>

              <button
                type="button"
                onClick={onRunLoadTest}
                disabled={isLoadTesting}
                className="h-9 px-3.5 rounded-md bg-[#111111] hover:bg-[#27272A] text-[#FFFFFF] text-[12px] font-medium inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                <Play className="w-3.5 h-3.5" />
                <span>{isLoadTesting ? 'Running 1,000 Orders…' : 'Run 1,000-Order Stress Test'}</span>
              </button>
            </div>

            {/* Moving request burst lane */}
            <div className="relative h-6 rounded border border-[#E4E4E0] bg-[#F2F2EF] overflow-hidden flex items-center px-3">
              <span className="font-mono text-[10.5px] text-[#52525B] z-10">
                {isLoadTesting
                  ? 'Streaming 1,000 concurrent checkout payloads…'
                  : loadTest
                  ? `Speedup: ${loadTest.speedup_factor}x · Parity Held: ${loadTest.parity_held_pct}%`
                  : 'Ready to stream 1,000 orders'}
              </span>
              <span
                className={`absolute left-40 w-2 h-2 rounded-full bg-[#1D4ED8] ${
                  isLoadTesting ? 'animate-packet-slide-fast' : 'animate-packet-slide'
                }`}
              />
              <span className="absolute left-40 w-2 h-2 rounded-full bg-[#047857] animate-packet-slide-delay-1" />
              <span className="absolute left-40 w-2 h-2 rounded-full bg-[#111111] animate-packet-slide-delay-2" />
            </div>

            <div className="h-[210px] w-full">
              {loadTest ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={loadTest.sample_series} layout="vertical" margin={{ left: 20, right: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E4E4E0" />
                    <XAxis type="number" tick={{ fontSize: 11, fontFamily: 'JetBrains Mono' }} />
                    <YAxis dataKey="metric" type="category" width={120} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="Legacy" fill="#9CA3AF" radius={[0, 3, 3, 0]} />
                    <Bar dataKey="Modern" fill="#111111" radius={[0, 3, 3, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center border border-dashed border-[#E4E4E0] rounded bg-[#F9F9F8] text-[12px] text-[#52525B]">
                  Click <strong>Run 1,000-Order Stress Test</strong> to measure live RPS & p95 latency.
                </div>
              )}
            </div>
          </div>

          {/* Day-2 Modern Plugins Switchboard */}
          <div className="bg-[#FFFFFF] border border-[#E4E4E0] rounded-md p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-mono text-[11px] uppercase text-[#52525B] flex items-center gap-1.5">
                  <Sliders className="w-3.5 h-3.5 text-[#1D4ED8]" />
                  <span>Day-2 Modern Plugins</span>
                </div>
                <h3 className="text-[15px] font-semibold text-[#111111]">
                  Isolated Extensibility Hooks
                </h3>
              </div>
              <span className="font-mono text-[10.5px] px-2 py-1 rounded border border-[#A7F3D0] bg-[#ECFDF5] text-[#047857] flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                Core Parity Locked 100%
              </span>
            </div>

            <div className="divide-y divide-[#E4E4E0] border border-[#E4E4E0] rounded-md">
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
                  <div key={item.key} className="p-3.5 flex items-center justify-between gap-4">
                    <div>
                      <div className="text-[13px] font-medium text-[#111111]">{item.title}</div>
                      <div className="text-[11.5px] text-[#52525B]">{item.desc}</div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={enabled}
                      onClick={() => onTogglePlugin(item.key)}
                      className={`px-3 py-1 rounded-md font-mono text-[11px] border transition-colors ${
                        enabled
                          ? 'bg-[#111111] text-[#FFFFFF] border-[#111111]'
                          : 'bg-[#F2F2EF] text-[#52525B] border-[#E4E4E0]'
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

        {/* Bottom — Intentional Delta Human Sign-Off */}
        <div className="bg-[#FFFFFF] border border-[#E4E4E0] rounded-md p-5 space-y-3">
          <div className="font-mono text-[11px] uppercase text-[#52525B]">
            Intentional Delta Human Sign-Off
          </div>
          {deltas.length === 0 ? (
            <p className="text-[12.5px] text-[#52525B]">
              No intentional deltas detected in the current run.
            </p>
          ) : (
            <div className="divide-y divide-[#E4E4E0] border border-[#E4E4E0] rounded-md">
              {deltas.slice(0, 6).map((d) => (
                <div key={d.test_id} className="px-4 py-2.5 flex items-center justify-between gap-4 text-[12px]">
                  <div className="space-y-0.5">
                    <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A]">
                      {d.test_id}
                    </span>
                    <span className="ml-2 text-[#111111]">
                      {d.field_diffs.map((f) => `${f.field}: ${f.legacy_val} → ${f.modern_val}`).join(', ')}
                    </span>
                  </div>
                  <label className="flex items-center gap-2 font-mono text-[11px] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={d.human_approved}
                      onChange={(e) => onApproveDelta(d.test_id, e.target.checked)}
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

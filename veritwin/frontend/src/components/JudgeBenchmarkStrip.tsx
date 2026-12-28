import React from 'react';
import { Play, Loader2 } from 'lucide-react';
import type { GraphPayload, LoadTestResult, MetricsResponse } from '../types';

interface JudgeBenchmarkStripProps {
  metrics: MetricsResponse | null;
  graph: GraphPayload | null;
  loadTest: LoadTestResult | null;
  isLoadTesting: boolean;
  onRunLoadTest: () => void;
  onInspectMismatch: () => void;
}

export const JudgeBenchmarkStrip: React.FC<JudgeBenchmarkStripProps> = ({
  metrics,
  graph,
  loadTest,
  isLoadTesting,
  onRunLoadTest,
  onInspectMismatch,
}) => {
  const parityPct = graph?.parity_pct ?? metrics?.parity_pct ?? null;
  const mismatchCount = graph?.mismatch_count ?? metrics?.mismatches ?? null;

  const legCC = metrics?.static.legacy.max_cyclomatic_complexity ?? null;
  const modCC = metrics?.static.modern.max_cyclomatic_complexity ?? null;
  const ccReduction = metrics?.static.complexity_reduction_pct ?? null;

  const legSec = metrics?.static.legacy.security.total_findings ?? null;
  const modSec = metrics?.static.modern.security_findings ?? null;

  // Live compute cost delta derived strictly from legacy vs modern latency ratio
  const computeCostDeltaPct =
    loadTest && loadTest.legacy_p95_ms > 0
      ? ((loadTest.modern_p95_ms - loadTest.legacy_p95_ms) /
          loadTest.legacy_p95_ms) *
        100
      : null;

  const hasMismatch = mismatchCount !== null && mismatchCount > 0;

  return (
    <section
      aria-label="Live Judge Benchmarks"
      className="shrink-0 bg-[var(--bg-surface)] border-b border-[var(--border)] px-5 py-2 transition-colors duration-150"
    >
      <div className="grid grid-cols-5 divide-x divide-[var(--border)]">
        {/* 1. Behavioral Parity */}
        <button
          type="button"
          onClick={() => {
            if (hasMismatch) onInspectMismatch();
          }}
          className="pr-4 text-left focus:outline-none group min-w-0"
        >
          <div className="text-[10px] font-medium uppercase tracking-[0.06em] text-[var(--text-muted)]">
            Behavioral Parity
          </div>
          <div className="mt-0.5 flex items-baseline gap-2 min-w-0">
            <span
              className="font-mono tabular-nums text-[15px] font-semibold"
              style={{
                color:
                  parityPct === null
                    ? 'var(--text-secondary)'
                    : hasMismatch
                      ? 'var(--crimson)'
                      : 'var(--emerald)',
              }}
            >
              {parityPct !== null ? `${parityPct.toFixed(1)}%` : '—'}
            </span>
            <span
              className="font-mono tabular-nums text-[10.5px] truncate"
              style={{
                color: hasMismatch ? 'var(--crimson)' : 'var(--text-secondary)',
              }}
            >
              {mismatchCount !== null
                ? hasMismatch
                  ? `${mismatchCount} mismatch${mismatchCount === 1 ? '' : 'es'}`
                  : '0 mismatches'
                : 'Loading…'}
            </span>
          </div>
        </button>

        {/* 2. Code Complexity */}
        <div className="px-4 min-w-0">
          <div className="text-[10px] font-medium uppercase tracking-[0.06em] text-[var(--text-muted)]">
            Code Complexity
          </div>
          <div className="mt-0.5 flex items-baseline gap-2 min-w-0">
            <span className="font-mono tabular-nums text-[15px] font-semibold text-[var(--text-primary)] whitespace-nowrap">
              {legCC !== null && modCC !== null ? `CC ${legCC} → ${modCC}` : '—'}
            </span>
            {ccReduction !== null && (
              <span className="font-mono tabular-nums text-[10.5px] text-[var(--emerald)] whitespace-nowrap">
                -{ccReduction.toFixed(0)}%
              </span>
            )}
          </div>
        </div>

        {/* 3. Security Flaws */}
        <div className="px-4 min-w-0">
          <div className="text-[10px] font-medium uppercase tracking-[0.06em] text-[var(--text-muted)]">
            Security Flaws
          </div>
          <div className="mt-0.5 flex items-baseline gap-2 min-w-0">
            <span className="font-mono tabular-nums text-[15px] font-semibold text-[var(--text-primary)] whitespace-nowrap">
              {legSec !== null && modSec !== null ? `${legSec} → ${modSec}` : '—'}
            </span>
            <span className="font-mono text-[10.5px] text-[var(--text-secondary)] truncate">
              SQLi / secrets
            </span>
          </div>
        </div>

        {/* 4. Throughput / Speedup */}
        <div className="px-4 min-w-0">
          <div className="text-[10px] font-medium uppercase tracking-[0.06em] text-[var(--text-muted)]">
            Throughput / Speedup
          </div>
          <div className="mt-0.5 flex items-center gap-2 min-w-0">
            {loadTest ? (
              <>
                <span className="font-mono tabular-nums text-[15px] font-semibold text-[var(--cobalt)] whitespace-nowrap">
                  {loadTest.speedup_factor.toFixed(2)}×
                </span>
                <span className="font-mono tabular-nums text-[10.5px] text-[var(--text-secondary)] truncate">
                  {loadTest.modern_rps.toFixed(0)} req/s
                </span>
              </>
            ) : (
              <button
                type="button"
                onClick={onRunLoadTest}
                disabled={isLoadTesting}
                className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-[var(--cobalt)] hover:underline disabled:opacity-60 whitespace-nowrap"
              >
                {isLoadTesting ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Play className="w-2.5 h-2.5 fill-current" />
                )}
                <span>{isLoadTesting ? 'Running…' : 'Run 1K Test'}</span>
              </button>
            )}
          </div>
        </div>

        {/* 5. Est. Compute Cost Delta */}
        <div className="pl-4 min-w-0">
          <div className="text-[10px] font-medium uppercase tracking-[0.06em] text-[var(--text-muted)]">
            Est. Compute Cost Delta
          </div>
          <div className="mt-0.5 flex items-baseline gap-2 min-w-0">
            {computeCostDeltaPct !== null ? (
              <>
                <span
                  className="font-mono tabular-nums text-[15px] font-semibold whitespace-nowrap"
                  style={{
                    color:
                      computeCostDeltaPct <= 0
                        ? 'var(--emerald)'
                        : 'var(--amber)',
                  }}
                >
                  {computeCostDeltaPct > 0 ? '+' : ''}
                  {computeCostDeltaPct.toFixed(1)}%
                </span>
                <span className="font-mono text-[10.5px] text-[var(--text-secondary)] truncate">
                  p95 ratio
                </span>
              </>
            ) : (
              <button
                type="button"
                onClick={onRunLoadTest}
                disabled={isLoadTesting}
                className="font-mono text-[11px] text-[var(--text-muted)] hover:text-[var(--cobalt)] transition-colors whitespace-nowrap"
              >
                {isLoadTesting ? 'Measuring…' : 'Run 1K Test'}
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

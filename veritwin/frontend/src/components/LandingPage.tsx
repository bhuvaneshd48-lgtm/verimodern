import React from 'react';
import {
  ArrowRight,
  Check,
  Code2,
  Globe,
  Loader2,
  Moon,
  Play,
  Sun,
} from 'lucide-react';
import type { GraphPayload, LoadTestResult, MetricsResponse } from '../types';

interface LandingPageProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onLaunchVeriTwin: () => void;
  onLaunchVeriModern: () => void;
  metrics: MetricsResponse | null;
  graph: GraphPayload | null;
  loadTest: LoadTestResult | null;
  isLoadTesting: boolean;
  onRunLoadTest: () => void;
}

const VERITWIN_POINTS = [
  'Upload a legacy website archive or run the ShopTwin demo',
  'Redact secrets locally before modernization',
  'Inspect file findings, code diff, and isolated preview',
  'Verify outputs and export an audit bundle',
];

const VERIMODERN_POINTS = [
  'Modernize individual C modules into Python 3',
  'Local AST secret scrubbing before cloud translation',
  'Differential verification across 1,000 test cases',
  'SHA-256 and Ed25519 integrity verification',
];

export const LandingPage: React.FC<LandingPageProps> = ({
  theme,
  onToggleTheme,
  onLaunchVeriTwin,
  onLaunchVeriModern,
  metrics,
  graph,
  loadTest,
  isLoadTesting,
  onRunLoadTest,
}) => {
  const isDark = theme === 'dark';
  const parityPct = graph?.parity_pct ?? metrics?.parity_pct ?? null;
  const speedup = loadTest ? loadTest.speedup_factor : null;
  const costDeltaPct =
    loadTest && loadTest.modern_rps > 0 && loadTest.legacy_rps > 0
      ? (loadTest.legacy_rps / loadTest.modern_rps - 1) * 100
      : null;

  return (
    <div className="min-h-screen w-full flex flex-col justify-between bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Header — 56px tall */}
      <header className="h-14 border-b border-[var(--border)] bg-[var(--bg-surface)]">
        <div className="h-full max-w-[1280px] mx-auto px-4 sm:px-8 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
            >
              <rect
                x="2.5"
                y="2.5"
                width="11.5"
                height="11.5"
                rx="2"
                stroke="var(--text-primary)"
                strokeWidth="1.8"
              />
              <rect
                x="10"
                y="10"
                width="11.5"
                height="11.5"
                rx="2"
                stroke="var(--verified)"
                strokeWidth="1.8"
              />
            </svg>
            <span className="text-[16px] font-semibold tracking-tight">
              VeriTM
            </span>
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={`Switch to ${isDark ? 'light' : 'dark'} theme`}
            title={`Switch to ${isDark ? 'light' : 'dark'} theme`}
            className="w-10 h-10 rounded-[6px] border border-[var(--border)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center justify-center transition-colors"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Main */}
      <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-8 py-12 flex flex-col justify-center gap-10">
        <section className="max-w-[720px] space-y-3">
          <h1 className="text-[32px] sm:text-[40px] font-semibold tracking-[-0.025em] leading-[1.12] text-[var(--text-primary)]">
            Modernize legacy code with proof it is safe
          </h1>
          <p className="text-[16px] text-[var(--text-secondary)] leading-relaxed">
            Use VeriTwin to audit and modernize a full web application, or open
            VeriModern to translate and verify individual C modules.
          </p>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
          {/* VeriTwin */}
          <div className="rounded-[10px] border border-[var(--border)] bg-[var(--bg-surface)] p-8 flex flex-col justify-between gap-8">
            <div className="space-y-4">
              <div className="flex items-center gap-2.5 text-[var(--primary)]">
                <Globe className="w-4 h-4" />
                <span className="text-[13px] font-medium">
                  Full application audit
                </span>
              </div>
              <div className="space-y-1">
                <h2 className="text-[20px] font-semibold text-[var(--text-primary)]">
                  VeriTwin
                </h2>
                <p className="text-[14px] text-[var(--text-secondary)] leading-relaxed">
                  Review uploaded legacy projects or the ShopTwin demo with
                  secret redaction, side-by-side code diff, and verification
                  evidence.
                </p>
              </div>
              <ul className="space-y-2 pt-2">
                {VERITWIN_POINTS.map((pt) => (
                  <li
                    key={pt}
                    className="flex items-start gap-2.5 text-[14px] text-[var(--text-secondary)]"
                  >
                    <Check className="w-4 h-4 text-[var(--verified)] shrink-0 mt-0.5" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>

            <button
              type="button"
              onClick={onLaunchVeriTwin}
              className="h-10 px-4 rounded-[6px] bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--btn-primary-text)] text-[13px] font-medium inline-flex items-center justify-center gap-2 self-start transition-colors"
            >
              <span>Open VeriTwin</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {/* VeriModern */}
          <div className="rounded-[10px] border border-[var(--border)] bg-[var(--bg-surface)] p-8 flex flex-col justify-between gap-8">
            <div className="space-y-4">
              <div className="flex items-center gap-2.5 text-[var(--verified)]">
                <Code2 className="w-4 h-4" />
                <span className="text-[13px] font-medium">
                  Module verification lab
                </span>
              </div>
              <div className="space-y-1">
                <h2 className="text-[20px] font-semibold text-[var(--text-primary)]">
                  VeriModern
                </h2>
                <p className="text-[14px] text-[var(--text-secondary)] leading-relaxed">
                  Rewrite C modules into Python 3 with differential testing,
                  auto-repair, and cryptographic proof.
                </p>
              </div>
              <ul className="space-y-2 pt-2">
                {VERIMODERN_POINTS.map((pt) => (
                  <li
                    key={pt}
                    className="flex items-start gap-2.5 text-[14px] text-[var(--text-secondary)]"
                  >
                    <Check className="w-4 h-4 text-[var(--verified)] shrink-0 mt-0.5" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>

            <button
              type="button"
              onClick={onLaunchVeriModern}
              className="h-10 px-4 rounded-[6px] border border-[var(--border)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] text-[var(--text-primary)] text-[13px] font-medium inline-flex items-center justify-center gap-2 self-start transition-colors"
            >
              <span>Open VeriModern</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>
      </main>

      {/* Live metrics footer (only measured data shown; action when unmeasured) */}
      <footer className="border-t border-[var(--border)] bg-[var(--bg-surface)]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-8 py-5 flex flex-wrap items-center gap-x-10 gap-y-4">
          <div>
            <div className="text-[13px] text-[var(--text-secondary)]">
              Throughput speedup
            </div>
            <div className="mt-0.5 font-mono text-[16px] font-semibold tabular-nums">
              {speedup !== null ? (
                <span className="text-[var(--verified)]">
                  {speedup.toFixed(2)}×
                </span>
              ) : (
                <button
                  type="button"
                  onClick={onRunLoadTest}
                  disabled={isLoadTesting}
                  className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--primary)] hover:underline"
                >
                  {isLoadTesting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Play className="w-4 h-4" />
                  )}
                  <span>{isLoadTesting ? 'Measuring…' : 'Run live test'}</span>
                </button>
              )}
            </div>
          </div>

          {parityPct !== null && (
            <div>
              <div className="text-[13px] text-[var(--text-secondary)]">
                Behavioral parity
              </div>
              <div
                className="mt-0.5 font-mono text-[16px] font-semibold tabular-nums"
                style={{
                  color: parityPct >= 100 ? 'var(--verified)' : 'var(--risk)',
                }}
              >
                {parityPct.toFixed(1)}%
              </div>
            </div>
          )}

          {costDeltaPct !== null && (
            <div>
              <div className="text-[13px] text-[var(--text-secondary)]">
                Compute cost delta
              </div>
              <div
                className="mt-0.5 font-mono text-[16px] font-semibold tabular-nums"
                style={{
                  color: costDeltaPct <= 0 ? 'var(--verified)' : 'var(--warning)',
                }}
              >
                {costDeltaPct > 0 ? '+' : ''}
                {costDeltaPct.toFixed(1)}%
              </div>
            </div>
          )}
        </div>
      </footer>
    </div>
  );
};

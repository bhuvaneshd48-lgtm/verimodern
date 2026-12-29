import React from 'react';
import {
  ArrowRight,
  Check,
  Globe,
  Code2,
  Sun,
  Moon,
  Play,
  Loader2,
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

const VERITWIN_BULLETS = [
  'Connect or upload a legacy website (+ ShopTwin live demo)',
  'Side-by-side Old vs. Modern website execution',
  'Live speed, accuracy & compute cost proof',
  'Interactive Copilot + Dev Mode engine view',
];

const VERIMODERN_BULLETS = [
  'Local AST Secret Scrubber (0 secrets sent to AI)',
  '1,000-case live differential verification & cluster graph',
  'Old vs. New code diff + Gemini retry attempts',
  'Tamper-evident Ed25519 / SHA-256 signed certificate',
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
    <div
      className="min-h-screen w-full flex flex-col justify-between transition-colors duration-200"
      style={{
        backgroundColor: isDark ? '#09090B' : '#FAF8F5',
        color: isDark ? '#F4F4F5' : '#0F172A',
      }}
    >
      {/* Top Minimal Header */}
      <header className="h-16 px-6 sm:px-10 max-w-[1200px] w-full mx-auto flex items-center justify-between">
        <div className="flex items-center gap-3">
          <svg
            width="24"
            height="24"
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
              stroke={isDark ? '#F4F4F5' : '#0F172A'}
              strokeWidth="1.8"
            />
            <rect
              x="10"
              y="10"
              width="11.5"
              height="11.5"
              rx="2"
              stroke="#059669"
              strokeWidth="1.8"
            />
          </svg>
          <div className="flex flex-col leading-none">
            <span className="text-[16px] font-bold tracking-tight">VeriTM</span>
            <span
              className="text-[10.5px] font-mono mt-1"
              style={{ color: isDark ? '#A1A1AA' : '#64748B' }}
            >
              Verified Legacy Modernization
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={`Switch to ${isDark ? 'light' : 'dark'} mode`}
          title={`Switch to ${isDark ? 'light' : 'dark'} mode`}
          className="w-9 h-9 rounded-full border flex items-center justify-center transition-colors"
          style={{
            borderColor: isDark ? '#27272A' : '#E2E0D8',
            backgroundColor: isDark ? '#111113' : '#FFFFFF',
            color: isDark ? '#F4F4F5' : '#334155',
          }}
        >
          {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </header>

      {/* Center Hero + Two Spacious Side-by-Side Cards */}
      <main className="flex-1 w-full max-w-[1120px] mx-auto px-6 py-8 sm:py-12 flex flex-col justify-center gap-10">
        {/* Hero */}
        <section className="text-center max-w-[740px] mx-auto space-y-4">
          <div
            className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full border font-mono text-[10.5px] tracking-[0.1em] uppercase"
            style={{
              borderColor: isDark ? '#27272A' : '#E2E0D8',
              backgroundColor: isDark ? '#111113' : '#FFFFFF',
              color: isDark ? '#10B981' : '#059669',
            }}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-[#059669]" />
            <span>Verified AI Modernization Engine</span>
          </div>

          <h1 className="text-[40px] sm:text-[52px] font-bold tracking-[-0.03em] leading-[1.08]">
            Modernize your{' '}
            <span style={{ color: '#059669' }}>legacy stack</span> with proof.
          </h1>

          <p
            className="text-[16px] sm:text-[17px] leading-relaxed"
            style={{ color: isDark ? '#A1A1AA' : '#475569' }}
          >
            Transform an entire legacy website end-to-end with VeriTwin — or
            rewrite and verify individual code modules with VeriModern.
          </p>
        </section>

        {/* Two Side-by-Side CivicSahay-Inspired Portal Cards */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
          {/* LEFT CARD: Crisp White — VeriTwin */}
          <div
            className="rounded-2xl border p-8 flex flex-col justify-between gap-7 transition-all duration-200"
            style={{
              backgroundColor: isDark ? '#141417' : '#FFFFFF',
              borderColor: isDark ? '#27272A' : '#E6E4DC',
              color: isDark ? '#F4F4F5' : '#0F172A',
            }}
          >
            <div className="space-y-5">
              <div className="flex items-center justify-between gap-3">
                <div
                  className="w-11 h-11 rounded-xl border flex items-center justify-center"
                  style={{
                    backgroundColor: isDark ? '#1C1C21' : '#F8FAFC',
                    borderColor: isDark ? '#2E2E36' : '#E2E8F0',
                  }}
                >
                  <Globe className="w-5 h-5" style={{ color: '#059669' }} />
                </div>
                <span
                  className="font-mono text-[10px] uppercase tracking-wider px-2.5 py-1 rounded-full border"
                  style={{
                    backgroundColor: isDark
                      ? 'rgba(16, 185, 129, 0.1)'
                      : 'rgba(5, 150, 105, 0.08)',
                    borderColor: isDark
                      ? 'rgba(16, 185, 129, 0.3)'
                      : 'rgba(5, 150, 105, 0.25)',
                    color: isDark ? '#10B981' : '#059669',
                  }}
                >
                  Full App Suite
                </span>
              </div>

              <div className="space-y-1.5">
                <h2 className="text-[26px] font-bold tracking-tight">
                  VeriTwin
                </h2>
                <div
                  className="text-[13px] font-medium"
                  style={{ color: isDark ? '#A1A1AA' : '#64748B' }}
                >
                  Full Website &amp; App Modernization
                </div>
              </div>

              <p
                className="text-[14px] leading-relaxed"
                style={{ color: isDark ? '#D4D4D8' : '#475569' }}
              >
                Connect or upload your legacy website, scrub secrets locally,
                run the VeriModern engine underneath, and launch a verified
                modern website side-by-side.
              </p>

              <ul className="space-y-2.5 pt-1">
                {VERITWIN_BULLETS.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2.5 text-[13.5px]"
                    style={{ color: isDark ? '#D4D4D8' : '#334155' }}
                  >
                    <Check
                      className="w-4 h-4 shrink-0 mt-0.5"
                      style={{ color: '#059669' }}
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <button
              type="button"
              onClick={onLaunchVeriTwin}
              className="w-full h-12 rounded-xl text-[14px] font-semibold inline-flex items-center justify-center gap-2 transition-opacity hover:opacity-92"
              style={{
                backgroundColor: isDark ? '#F4F4F5' : '#0F172A',
                color: isDark ? '#09090B' : '#FFFFFF',
              }}
            >
              <span>Launch VeriTwin</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {/* RIGHT CARD: Sleek Deep Obsidian Dark Card (#0B1120) — VeriModern */}
          <div
            className="rounded-2xl border p-8 flex flex-col justify-between gap-7 transition-all duration-200"
            style={{
              backgroundColor: '#0B1120',
              borderColor: '#1E293B',
              color: '#F8FAFC',
            }}
          >
            <div className="space-y-5">
              <div className="flex items-center justify-between gap-3">
                <div
                  className="w-11 h-11 rounded-xl border flex items-center justify-center"
                  style={{
                    backgroundColor: '#111C33',
                    borderColor: '#253552',
                  }}
                >
                  <Code2 className="w-5 h-5" style={{ color: '#10B981' }} />
                </div>
                <span
                  className="font-mono text-[10px] uppercase tracking-wider px-2.5 py-1 rounded-full border"
                  style={{
                    backgroundColor: 'rgba(16, 185, 129, 0.12)',
                    borderColor: 'rgba(16, 185, 129, 0.35)',
                    color: '#34D399',
                  }}
                >
                  Engine Lab
                </span>
              </div>

              <div className="space-y-1.5">
                <h2 className="text-[26px] font-bold tracking-tight text-white">
                  VeriModern
                </h2>
                <div className="text-[13px] font-medium text-[#94A3B8]">
                  Code-Only Engine &amp; Verification Lab
                </div>
              </div>

              <p className="text-[14px] leading-relaxed text-[#CBD5E1]">
                Modernize individual legacy code modules (C → Python 3) with
                local AST secret scrubbing, 1,000 live differential test cases,
                auto-repair, and cryptographic proof.
              </p>

              <ul className="space-y-2.5 pt-1">
                {VERIMODERN_BULLETS.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2.5 text-[13.5px] text-[#E2E8F0]"
                  >
                    <Check
                      className="w-4 h-4 shrink-0 mt-0.5"
                      style={{ color: '#10B981' }}
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <button
              type="button"
              onClick={onLaunchVeriModern}
              className="w-full h-12 rounded-xl bg-[#10B981] hover:bg-[#059669] text-[#052E16] text-[14px] font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <span>Launch VeriModern</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>
      </main>

      {/* Bottom 4-Stat Proof Bar (Full-Width Crisp Strip — Live Values Only) */}
      <footer
        className="w-full border-t transition-colors duration-200"
        style={{
          backgroundColor: isDark ? '#111113' : '#FFFFFF',
          borderColor: isDark ? '#27272A' : '#E6E4DC',
        }}
      >
        <div
          className="max-w-[1120px] mx-auto px-6 py-5 grid grid-cols-2 md:grid-cols-4 divide-y md:divide-y-0 md:divide-x"
          style={{ borderColor: isDark ? '#27272A' : '#E6E4DC' }}
        >
          <div className="py-2 md:py-0 md:pr-6 text-center">
            <div className="font-mono tabular-nums text-[22px] font-bold">
              {speedup !== null ? (
                <span style={{ color: '#059669' }}>
                  {speedup.toFixed(2)}×
                </span>
              ) : (
                <button
                  type="button"
                  onClick={onRunLoadTest}
                  disabled={isLoadTesting}
                  className="inline-flex items-center gap-1.5 text-[14px] font-medium hover:underline"
                  style={{ color: '#2563EB' }}
                >
                  {isLoadTesting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Play className="w-3 h-3 fill-current" />
                  )}
                  <span>{isLoadTesting ? 'Measuring…' : 'Run Live Test'}</span>
                </button>
              )}
            </div>
            <div
              className="text-[11.5px] mt-1"
              style={{ color: isDark ? '#A1A1AA' : '#64748B' }}
            >
              Faster Throughput
            </div>
          </div>

          <div
            className="py-2 md:py-0 md:px-6 text-center"
            style={{ borderColor: isDark ? '#27272A' : '#E6E4DC' }}
          >
            <div
              className="font-mono tabular-nums text-[22px] font-bold"
              style={{
                color:
                  parityPct === null
                    ? undefined
                    : parityPct >= 100
                      ? '#059669'
                      : '#DC2626',
              }}
            >
              {parityPct !== null ? `${parityPct.toFixed(0)}%` : '—'}
            </div>
            <div
              className="text-[11.5px] mt-1"
              style={{ color: isDark ? '#A1A1AA' : '#64748B' }}
            >
              Behavioral Parity
            </div>
          </div>

          <div
            className="py-2 md:py-0 md:px-6 text-center"
            style={{ borderColor: isDark ? '#27272A' : '#E6E4DC' }}
          >
            <div
              className="font-mono tabular-nums text-[22px] font-bold"
              style={{
                color:
                  costDeltaPct !== null && costDeltaPct <= 0
                    ? '#059669'
                    : undefined,
              }}
            >
              {costDeltaPct !== null
                ? `${costDeltaPct > 0 ? '+' : ''}${costDeltaPct.toFixed(1)}%`
                : '—'}
            </div>
            <div
              className="text-[11.5px] mt-1"
              style={{ color: isDark ? '#A1A1AA' : '#64748B' }}
            >
              Compute Cost
            </div>
          </div>

          <div
            className="py-2 md:py-0 md:pl-6 text-center"
            style={{ borderColor: isDark ? '#27272A' : '#E6E4DC' }}
          >
            <div className="font-mono tabular-nums text-[22px] font-bold">
              1,000+
            </div>
            <div
              className="text-[11.5px] mt-1"
              style={{ color: isDark ? '#A1A1AA' : '#64748B' }}
            >
              Live Test Cases
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

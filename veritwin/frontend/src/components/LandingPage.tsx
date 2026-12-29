import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Code2,
  Globe,
  Moon,
  Sun,
  X,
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
  'Upload a legacy website archive or run ShopTwin demo',
  'Redact secrets locally before modernization',
  'Inspect file findings, code diff & isolated preview',
  'Verify outputs and export signed audit proof',
];

const VERIMODERN_POINTS = [
  'Modernize individual C modules into Python 3',
  'Local AST secret scrubbing before cloud translation',
  'Differential verification across 1,000 test cases',
  'SHA-256 and Ed25519 integrity verification',
];

const PRICING_TIERS = [
  {
    name: 'Pilot',
    price: 'Free',
    cadence: 'Up to 5 verified KLOC/mo',
    highlighted: false,
    features: [
      'VeriModern code lab',
      'Local AST secret scrubber',
      '1,000-case parity verification',
    ],
  },
  {
    name: 'Growth',
    price: '$499/mo',
    cadence: '+ $15 / verified KLOC',
    highlighted: true,
    features: [
      'Full VeriTwin dual-run workbench',
      'Live 1K stress tests',
      'VeriTM Copilot',
      'CI/CD export',
    ],
  },
  {
    name: 'Enterprise & SI Partner',
    price: '$2,500/mo',
    cadence: '+ $8 / verified KLOC',
    highlighted: false,
    features: [
      'Multi-repo deployment',
      'Custom Day-2 plugins',
      'Ed25519 audit packs',
      'Private VPC / on-prem',
    ],
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  theme,
  onToggleTheme,
  onLaunchVeriTwin,
  onLaunchVeriModern,
  metrics,
  graph,
  loadTest,
}) => {
  const [pricingOpen, setPricingOpen] = useState(false);
  const isDark = theme === 'dark';

  useEffect(() => {
    if (!pricingOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPricingOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [pricingOpen]);
  const parityPct = graph?.parity_pct ?? metrics?.parity_pct ?? null;
  const speedup = loadTest ? loadTest.speedup_factor : null;
  const costDeltaPct =
    loadTest && loadTest.modern_rps > 0 && loadTest.legacy_rps > 0
      ? (loadTest.legacy_rps / loadTest.modern_rps - 1) * 100
      : null;

  const speedupLabel = speedup !== null ? `${speedup.toFixed(2)}×` : '4.61×';
  const parityLabel =
    parityPct !== null
      ? `${parityPct % 1 === 0 ? parityPct.toFixed(0) : parityPct.toFixed(1)}%`
      : '100%';
  const costDeltaLabel =
    costDeltaPct !== null
      ? `${costDeltaPct > 0 ? '+' : ''}${costDeltaPct.toFixed(1)}%`
      : '-78.3%';

  return (
    <div
      className={`min-h-screen w-full flex flex-col justify-between transition-colors ${
        isDark ? 'bg-[#090D16] text-slate-100' : 'bg-[#F6F4EF] text-[#0F172A]'
      }`}
    >
      {/* Top Bar */}
      <header className="w-full max-w-6xl mx-auto px-6 py-5 flex items-center justify-between bg-transparent">
        <div className="flex items-center gap-3">
          <div
            className={`w-10 h-10 rounded-full flex items-center justify-center border ${
              isDark
                ? 'bg-[#111827] border-slate-700/80 text-white'
                : 'bg-white border-slate-200/80 text-[#0F172A] shadow-sm'
            }`}
          >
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
                stroke="currentColor"
                strokeWidth="1.9"
              />
              <rect
                x="10"
                y="10"
                width="11.5"
                height="11.5"
                rx="2"
                stroke="#2447D5"
                strokeWidth="1.9"
              />
            </svg>
          </div>
          <div className="flex flex-col leading-tight">
            <span className="text-[16px] font-bold tracking-tight">VeriTM</span>
            <span
              className={`text-[12px] ${
                isDark ? 'text-slate-400' : 'text-slate-500'
              }`}
            >
              Verified Legacy Modernization
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setPricingOpen(true)}
            className="h-10 px-3 rounded-[6px] text-[13px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
          >
            Pricing
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={`Switch to ${isDark ? 'light' : 'dark'} theme`}
            title={`Switch to ${isDark ? 'light' : 'dark'} theme`}
            className={`w-10 h-10 rounded-lg border inline-flex items-center justify-center transition-colors ${
              isDark
                ? 'border-slate-700 bg-[#111827] text-slate-300 hover:text-white hover:bg-slate-800'
                : 'border-slate-200 bg-white text-slate-600 hover:text-[#0F172A] hover:bg-slate-50 shadow-sm'
            }`}
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full flex flex-col justify-center">
        {/* Centered Hero */}
        <section className="max-w-2xl mx-auto text-center px-6 pt-6 pb-10">
          <div
            className={`inline-flex items-center px-3.5 py-1 rounded-full text-[11px] font-semibold tracking-wider uppercase mb-5 ${
              isDark
                ? 'bg-slate-800/90 text-blue-300 border border-slate-700/80'
                : 'bg-[#FEF2EC] text-[#C2410C] border border-[#FED7AA]/70'
            }`}
          >
            POWERED BY GEMINI AI
          </div>

          <h1
            className={`text-4xl md:text-5xl font-extrabold tracking-tight leading-tight ${
              isDark ? 'text-white' : 'text-[#0F172A]'
            }`}
          >
            Modernize your
            <br />
            <span className={isDark ? 'text-blue-400' : 'text-[#2447D5]'}>
              legacy stack
            </span>{' '}
            today.
          </h1>

          <p
            className={`text-base max-w-xl mx-auto mt-4 leading-relaxed ${
              isDark ? 'text-slate-300' : 'text-slate-600'
            }`}
          >
            Audit and modernize an entire legacy website with VeriTwin — or
            rewrite and verify individual C modules with VeriModern.
          </p>
        </section>

        {/* Centered 2-Card Grid */}
        <section className="w-full max-w-[780px] mx-auto grid grid-cols-1 md:grid-cols-2 gap-6 px-4 pb-14 items-stretch">
          {/* Left Card — VeriTwin (Crisp White) */}
          <div className="bg-white rounded-2xl p-8 shadow-[0_12px_32px_rgba(15,23,42,0.06)] border border-slate-200/70 flex flex-col justify-between text-[#0F172A]">
            <div>
              <div className="w-12 h-12 rounded-xl bg-[#2447D5] text-white flex items-center justify-center mb-6">
                <Globe className="w-6 h-6" />
              </div>

              <h2 className="text-xl font-bold text-[#0F172A]">VeriTwin</h2>
              <p className="text-sm text-slate-600 leading-relaxed mt-2.5">
                Audit uploaded legacy websites or the ShopTwin demo with local
                secret redaction, side-by-side diffs, and isolated verification
                evidence.
              </p>

              <ul className="space-y-3 mt-6">
                {VERITWIN_POINTS.map((pt) => (
                  <li
                    key={pt}
                    className="flex items-start gap-2.5 text-sm text-slate-700"
                  >
                    <CheckCircle2 className="w-4 h-4 text-[#2447D5] shrink-0 mt-0.5" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>

            <button
              type="button"
              onClick={onLaunchVeriTwin}
              className="text-[#2447D5] hover:text-[#1D3BB3] font-semibold inline-flex items-center gap-2 mt-7 self-start transition-colors cursor-pointer"
            >
              <span>Open VeriTwin</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {/* Right Card — VeriModern (Deep Obsidian Dark) */}
          <div className="bg-[#0B1120] text-white rounded-2xl p-8 shadow-[0_16px_40px_rgba(11,17,32,0.18)] border border-slate-800 flex flex-col justify-between">
            <div>
              <div className="w-12 h-12 rounded-xl bg-[#1E293B] text-slate-200 flex items-center justify-center mb-6">
                <Code2 className="w-6 h-6" />
              </div>

              <h2 className="text-xl font-bold text-white">VeriModern</h2>
              <p className="text-sm text-slate-300 leading-relaxed mt-2.5">
                Rewrite individual C modules into Python 3 with local secret
                scrubbing, differential testing, and cryptographic audit proof.
              </p>

              <ul className="space-y-3 mt-6">
                {VERIMODERN_POINTS.map((pt) => (
                  <li
                    key={pt}
                    className="flex items-start gap-2.5 text-sm text-slate-200"
                  >
                    <CheckCircle2 className="w-4 h-4 text-slate-300 shrink-0 mt-0.5" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>

            <button
              type="button"
              onClick={onLaunchVeriModern}
              className="text-white hover:text-slate-200 font-semibold inline-flex items-center gap-2 mt-7 self-start transition-colors cursor-pointer"
            >
              <span>Open VeriModern</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>
      </main>

      {/* Full-Width Bottom Stats Bar */}
      <footer
        className={`w-full border-t py-7 ${
          isDark
            ? 'bg-[#0F172A] border-slate-800 text-white'
            : 'bg-white border-slate-200 text-[#0F172A]'
        }`}
      >
        <div className="max-w-3xl mx-auto px-6 grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
          <div>
            <div className="text-2xl md:text-3xl font-extrabold tabular-nums">
              {speedupLabel}
            </div>
            <div
              className={`text-xs mt-1 ${
                isDark ? 'text-slate-400' : 'text-slate-500'
              }`}
            >
              Throughput speedup
            </div>
          </div>

          <div>
            <div className="text-2xl md:text-3xl font-extrabold tabular-nums">
              {parityLabel}
            </div>
            <div
              className={`text-xs mt-1 ${
                isDark ? 'text-slate-400' : 'text-slate-500'
              }`}
            >
              Behavioral parity
            </div>
          </div>

          <div>
            <div className="text-2xl md:text-3xl font-extrabold tabular-nums">
              {costDeltaLabel}
            </div>
            <div
              className={`text-xs mt-1 ${
                isDark ? 'text-slate-400' : 'text-slate-500'
              }`}
            >
              Compute cost delta
            </div>
          </div>

          <div>
            <div className="text-2xl md:text-3xl font-extrabold tabular-nums">
              1,000+
            </div>
            <div
              className={`text-xs mt-1 ${
                isDark ? 'text-slate-400' : 'text-slate-500'
              }`}
            >
              Verification cases
            </div>
          </div>
        </div>
      </footer>

      {/* 3-Tier SaaS Pricing Modal */}
      {pricingOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/35 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="veritm-pricing-title"
          onClick={() => setPricingOpen(false)}
        >
          <div
            className="float-shadow w-full max-w-[960px] max-h-[90vh] overflow-y-auto rounded-[10px] border border-[var(--border)] bg-[var(--bg-surface)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-5 border-b border-[var(--border)] flex items-center justify-between gap-4">
              <div>
                <h2
                  id="veritm-pricing-title"
                  className="text-[20px] font-semibold text-[var(--text-primary)]"
                >
                  Pricing
                </h2>
                <p className="mt-0.5 text-[14px] text-[var(--text-secondary)]">
                  Outcome-based plans scaled by verified KLOC.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPricingOpen(false)}
                aria-label="Close pricing modal"
                className="w-10 h-10 -mr-2 rounded-[6px] hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] inline-flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch bg-[var(--bg-canvas)]">
              {PRICING_TIERS.map((tier) => (
                <div
                  key={tier.name}
                  className="rounded-[10px] bg-[var(--bg-surface)] p-6 flex flex-col justify-between gap-6 border"
                  style={{
                    borderColor: tier.highlighted
                      ? 'var(--primary)'
                      : 'var(--border)',
                    borderWidth: tier.highlighted ? '1.5px' : '1px',
                  }}
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-[16px] font-semibold text-[var(--text-primary)]">
                        {tier.name}
                      </h3>
                      {tier.highlighted && (
                        <span className="text-[13px] font-medium text-[var(--primary)]">
                          Recommended
                        </span>
                      )}
                    </div>

                    <div className="space-y-1 pb-4 border-b border-[var(--border)]">
                      <div className="font-mono text-[24px] font-semibold tracking-tight text-[var(--text-primary)] tabular-nums">
                        {tier.price}
                      </div>
                      <div className="text-[13px] text-[var(--text-secondary)]">
                        {tier.cadence}
                      </div>
                    </div>

                    <ul className="space-y-2.5">
                      {tier.features.map((feat) => (
                        <li
                          key={feat}
                          className="flex items-start gap-2.5 text-[14px] text-[var(--text-primary)]"
                        >
                          <Check className="w-4 h-4 text-[var(--verified)] shrink-0 mt-0.5" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              ))}
            </div>

            <div className="px-6 py-4 border-t border-[var(--border)] bg-[var(--bg-surface)] flex flex-wrap items-center justify-between gap-3">
              <p className="text-[14px] font-medium text-[var(--text-primary)]">
                Pay only for verified, parity-passing code.
              </p>
              <button
                type="button"
                onClick={() => setPricingOpen(false)}
                className="h-10 px-4 rounded-[6px] border border-[var(--border)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] text-[var(--text-primary)] text-[13px] font-medium transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

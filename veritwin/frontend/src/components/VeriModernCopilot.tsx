import React, { useMemo, useState } from 'react';
import {
  MessageSquare,
  X,
  Send,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  Play,
  Loader2,
} from 'lucide-react';
import type {
  BusinessRule,
  GraphPayload,
  LoadTestResult,
  MetricsResponse,
  PluginConfig,
} from '../types';

interface VeriModernCopilotProps {
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  metrics: MetricsResponse | null;
  graph: GraphPayload | null;
  loadTest: LoadTestResult | null;
  isLoadTesting: boolean;
  onRunLoadTest: () => void;
  plugins: PluginConfig;
  rules: BusinessRule[];
}

interface QaMessage {
  id: string;
  question: string;
  answer: string;
}

const PRESET_QUESTIONS = [
  'Why is v2 faster?',
  'What changed in HDFC10?',
  'How were secrets protected?',
  'What business rules migrated?',
];

export const VeriModernCopilot: React.FC<VeriModernCopilotProps> = ({
  open,
  onOpen,
  onClose,
  metrics,
  graph,
  loadTest,
  isLoadTesting,
  onRunLoadTest,
  plugins,
  rules,
}) => {
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<QaMessage[]>([]);

  const bankNode = useMemo(() => {
    if (!graph) return null;
    return (
      graph.nodes.find(
        (n) => n.data.rule_id === 'BANK_OFFER_03' && n.data.side === 'modern'
      ) ?? graph.nodes.find((n) => n.data.rule_id === 'BANK_OFFER_03') ?? null
    );
  }, [graph]);

  const legCC = metrics?.static.legacy.max_cyclomatic_complexity ?? null;
  const modCC = metrics?.static.modern.max_cyclomatic_complexity ?? null;
  const legSec = metrics?.static.legacy.security.total_findings ?? null;
  const modSec = metrics?.static.modern.security_findings ?? null;
  const parityPct = graph?.parity_pct ?? metrics?.parity_pct ?? null;
  const mismatches = graph?.mismatch_count ?? metrics?.mismatches ?? 0;

  const activePlugins = useMemo(() => {
    const enabled: string[] = [];
    if (plugins.fraud_scorer_enabled) enabled.push('AI Fraud Scorer');
    if (plugins.pii_redactor_enabled) enabled.push('PII Redactor');
    if (plugins.async_invoice_enabled) enabled.push('Async Invoice');
    return enabled;
  }, [plugins]);

  const computeCostDeltaPct =
    loadTest && loadTest.legacy_p95_ms > 0
      ? ((loadTest.modern_p95_ms - loadTest.legacy_p95_ms) /
          loadTest.legacy_p95_ms) *
        100
      : null;

  const answerQuestion = (rawQ: string): string => {
    const q = rawQ.trim().toLowerCase();

    if (q.includes('faster') || q.includes('speed') || q.includes('perf') || q.includes('throughput') || q.includes('cost')) {
      if (loadTest) {
        const costText =
          computeCostDeltaPct !== null
            ? `${computeCostDeltaPct > 0 ? '+' : ''}${computeCostDeltaPct.toFixed(1)}% p95 latency delta`
            : 'N/A';
        return `ShopModern v2 replaces the monolithic serial checkout (CC ${legCC ?? '—'}) with modular services executed concurrently via ThreadPoolExecutor: ${loadTest.modern_rps.toFixed(0)} req/s vs ${loadTest.legacy_rps.toFixed(0)} req/s (${loadTest.speedup_factor.toFixed(2)}× speedup, ${costText}) while holding ${loadTest.parity_held_pct.toFixed(1)}% parity across ${loadTest.total_requests} orders.`;
      }
      return `ShopModern v2 lowers max cyclomatic complexity from ${legCC ?? '—'} to ${modCC ?? '—'} and isolates I/O into modular async-ready services. Click "Run 1K Test" in the benchmark strip to measure live throughput and p95 latency ratio.`;
    }

    if (q.includes('hdfc') || q.includes('bank') || q.includes('coupon') || q.includes('changed') || q.includes('fix')) {
      const statusText =
        bankNode?.data.parity_status === 'crimson'
          ? 'currently has an active mismatch (crimson node) — run Auto-Repair in Diff Graph to patch it live'
          : 'is verified at emerald parity';
      return `BANK_OFFER_03 (HDFC10) ${statusText}. In modern_engine/services/coupons.py, the 10% HDFC10 bank offer must apply on \`after_festive\` (post-BBD20 amount), capped at ₹1,000.00, rather than on raw \`subtotal\`.`;
    }

    if (q.includes('secret') || q.includes('security') || q.includes('sqli') || q.includes('pii') || q.includes('protect')) {
      const sqli = metrics?.static.legacy.security.sqli_risks ?? 0;
      const bare = metrics?.static.legacy.security.bare_excepts ?? 0;
      return `AST static scanning flagged ${legSec ?? '—'} legacy security findings (${sqli} SQLi pattern risk${sqli === 1 ? '' : 's'}, ${bare} bare except${bare === 1 ? '' : 's'}) and reduced them to ${modSec ?? 0} in v2. Sensitive literals/tokens are redacted locally before any LLM call (0 raw secrets sent to Gemini), and PII Redactor plugin is ${plugins.pii_redactor_enabled ? 'active' : 'paused'}.`;
    }

    if (q.includes('rule') || q.includes('migrat') || q.includes('business')) {
      const approved = rules.filter((r) => r.status === 'approved').length;
      const dead = rules.filter((r) => r.status === 'dead_code').length;
      const ids = rules
        .slice(0, 6)
        .map((r) => r.rule_id)
        .join(', ');
      return `${rules.length} legacy business rules extracted (${approved} approved, ${dead} pruned as dead code): ${ids}${rules.length > 6 ? '…' : ''}. Current live parity is ${parityPct !== null ? `${parityPct.toFixed(1)}%` : '—'} with ${mismatches} active mismatch${mismatches === 1 ? '' : 'es'}.`;
    }

    return `Live state — Parity: ${parityPct !== null ? `${parityPct.toFixed(1)}%` : '—'} (${mismatches} mismatch${mismatches === 1 ? '' : 'es'}), Complexity: CC ${legCC ?? '—'} → ${modCC ?? '—'}, Security: ${legSec ?? '—'} → ${modSec ?? '—'}, Active plugins: ${activePlugins.join(', ') || 'None'}${loadTest ? `, Load test: ${loadTest.speedup_factor.toFixed(2)}× speedup (${loadTest.modern_rps.toFixed(0)} req/s)` : ''}.`;
  };

  const submitQuestion = (question: string) => {
    const trimmed = question.trim();
    if (!trimmed) return;
    const answer = answerQuestion(trimmed);
    setMessages((prev) => [
      ...prev.slice(-3),
      { id: `${Date.now()}-${prev.length}`, question: trimmed, answer },
    ]);
    setInput('');
  };

  return (
    <>
      {/* Sleek Bottom-Right Floating Pill */}
      {!open && (
        <button
          type="button"
          onClick={onOpen}
          className="fixed bottom-5 right-5 z-40 h-10 px-4 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] text-[var(--text-primary)] text-[12.5px] font-medium inline-flex items-center gap-2 transition-colors duration-150"
          style={{ boxShadow: '0 4px 16px rgba(15, 23, 42, 0.08)' }}
        >
          <span className="w-2 h-2 rounded-full bg-[var(--emerald)]" />
          <MessageSquare className="w-3.5 h-3.5 text-[var(--cobalt)]" />
          <span>VeriModern Copilot</span>
        </button>
      )}

      {/* Split-Screen Modernization Briefing Modal */}
      {open && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-5"
          role="dialog"
          aria-modal="true"
          aria-label="VeriModern Copilot Split-Screen Briefing"
          onClick={onClose}
        >
          <div
            className="w-full max-w-5xl max-h-[88vh] bg-[var(--bg-surface)] border border-[var(--border)] rounded-lg flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-5 py-3.5 border-b border-[var(--border)] bg-[var(--bg-elevated)] flex items-center justify-between gap-4 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-2 h-2 rounded-full bg-[var(--emerald)] shrink-0" />
                <span className="text-[13.5px] font-semibold text-[var(--text-primary)] truncate">
                  VeriModern Copilot — Modernization Briefing
                </span>
                <span
                  className="font-mono text-[10px] px-2 py-0.5 rounded border whitespace-nowrap"
                  style={{
                    color: mismatches > 0 ? 'var(--crimson)' : 'var(--emerald)',
                    borderColor:
                      mismatches > 0
                        ? 'var(--crimson-border)'
                        : 'var(--emerald-border)',
                    backgroundColor:
                      mismatches > 0
                        ? 'var(--crimson-soft)'
                        : 'var(--emerald-soft)',
                  }}
                >
                  {parityPct !== null ? `${parityPct.toFixed(1)}% PARITY` : 'LIVE'}
                </span>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded hover:bg-[var(--border)] text-[var(--text-secondary)]"
                aria-label="Close briefing"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Split-Screen Side-by-Side Comparison */}
            <div className="flex-1 min-h-0 overflow-y-auto p-6 grid grid-cols-1 md:grid-cols-2 gap-5 bg-[var(--bg-canvas)]">
              {/* LEFT: ShopLegacy v1 — Monolith */}
              <div className="p-5 space-y-4 rounded-md border border-[var(--border)] bg-[var(--bg-surface)]">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--crimson)]">
                      Before Modernization
                    </div>
                    <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
                      ShopLegacy v1 — Monolith
                    </h3>
                  </div>
                  <AlertTriangle className="w-4 h-4 text-[var(--crimson)] shrink-0" />
                </div>

                <div className="grid grid-cols-3 gap-2.5 font-mono">
                  <div className="p-2.5 rounded border border-[var(--border)] bg-[var(--bg-surface)]">
                    <div className="text-[9.5px] uppercase text-[var(--text-muted)]">
                      Complexity
                    </div>
                    <div className="text-[15px] font-semibold text-[var(--crimson)] tabular-nums">
                      CC {legCC ?? '—'}
                    </div>
                  </div>
                  <div className="p-2.5 rounded border border-[var(--border)] bg-[var(--bg-surface)]">
                    <div className="text-[9.5px] uppercase text-[var(--text-muted)]">
                      Sec Flaws
                    </div>
                    <div className="text-[15px] font-semibold text-[var(--crimson)] tabular-nums">
                      {legSec ?? '—'}
                    </div>
                  </div>
                  <div className="p-2.5 rounded border border-[var(--border)] bg-[var(--bg-surface)]">
                    <div className="text-[9.5px] uppercase text-[var(--text-muted)]">
                      Throughput
                    </div>
                    <div className="text-[13px] font-semibold text-[var(--text-primary)] tabular-nums">
                      {loadTest ? `${loadTest.legacy_rps.toFixed(0)}/s` : '—'}
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="font-mono text-[10px] uppercase text-[var(--text-muted)]">
                    Tangled Monolith Rule (legacy_engine/calculate_checkout.py)
                  </div>
                  <pre className="p-3.5 rounded border border-[var(--border)] bg-[var(--bg-canvas)] font-mono text-[10.5px] leading-relaxed text-[var(--text-primary)] overflow-x-auto max-h-[240px]">
                    {bankNode?.data.legacy_code_snippet ??
                      '# Select BANK_OFFER_03 to inspect legacy code.'}
                  </pre>
                </div>
              </div>

              {/* RIGHT: ShopModern v2 — Verified Modular */}
              <div className="p-5 space-y-4 rounded-md border border-[var(--emerald-border)] bg-[var(--bg-surface)]">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--emerald)]">
                      After Verification &amp; Repair
                    </div>
                    <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
                      ShopModern v2 — Verified Modular
                    </h3>
                  </div>
                  <CheckCircle2 className="w-4 h-4 text-[var(--emerald)] shrink-0" />
                </div>

                <div className="grid grid-cols-3 gap-2.5 font-mono">
                  <div className="p-2.5 rounded border border-[var(--border)] bg-[var(--bg-surface)]">
                    <div className="text-[9.5px] uppercase text-[var(--text-muted)]">
                      Complexity
                    </div>
                    <div className="text-[15px] font-semibold text-[var(--emerald)] tabular-nums">
                      CC {modCC ?? '—'}
                    </div>
                  </div>
                  <div className="p-2.5 rounded border border-[var(--border)] bg-[var(--bg-surface)]">
                    <div className="text-[9.5px] uppercase text-[var(--text-muted)]">
                      Sec Flaws
                    </div>
                    <div className="text-[15px] font-semibold text-[var(--emerald)] tabular-nums">
                      {modSec ?? '—'}
                    </div>
                  </div>
                  <div className="p-2.5 rounded border border-[var(--border)] bg-[var(--bg-surface)]">
                    <div className="text-[9.5px] uppercase text-[var(--text-muted)]">
                      Speedup
                    </div>
                    <div className="text-[13px] font-semibold text-[var(--cobalt)] tabular-nums">
                      {loadTest ? (
                        `${loadTest.speedup_factor.toFixed(2)}×`
                      ) : (
                        <button
                          type="button"
                          onClick={onRunLoadTest}
                          disabled={isLoadTesting}
                          className="inline-flex items-center gap-1 text-[10.5px] hover:underline"
                        >
                          {isLoadTesting ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Play className="w-2.5 h-2.5 fill-current" />
                          )}
                          <span>Run 1K</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Live Cost Delta + Day-2 Plugins */}
                <div className="flex flex-wrap items-center gap-2 text-[10.5px] font-mono">
                  {computeCostDeltaPct !== null && (
                    <span className="px-2 py-0.5 rounded border border-[var(--emerald-border)] bg-[var(--emerald-soft)] text-[var(--emerald)] tabular-nums">
                      Est. Cost Delta: {computeCostDeltaPct > 0 ? '+' : ''}
                      {computeCostDeltaPct.toFixed(1)}%
                    </span>
                  )}
                  {activePlugins.map((p) => (
                    <span
                      key={p}
                      className="px-2 py-0.5 rounded border border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)] inline-flex items-center gap-1"
                    >
                      <ShieldCheck className="w-2.5 h-2.5 text-[var(--emerald)]" />
                      {p}
                    </span>
                  ))}
                </div>

                <div className="space-y-1.5">
                  <div className="font-mono text-[10px] uppercase text-[var(--text-muted)]">
                    Verified Modular Service (modern_engine/services/coupons.py)
                  </div>
                  <pre className="p-3.5 rounded border border-[var(--emerald-border)] bg-[var(--bg-canvas)] font-mono text-[10.5px] leading-relaxed text-[var(--text-primary)] overflow-x-auto max-h-[240px]">
                    {bankNode?.data.modern_code_snippet ??
                      '# Select BANK_OFFER_03 to inspect modern code.'}
                  </pre>
                </div>
              </div>
            </div>

            {/* Interactive Q&A Bar */}
            <div className="shrink-0 border-t border-[var(--border)] bg-[var(--bg-surface)] px-6 py-4 space-y-3">
              {messages.length > 0 && (
                <div className="max-h-[140px] overflow-y-auto space-y-2 pr-1">
                  {messages.map((m) => (
                    <div
                      key={m.id}
                      className="rounded border border-[var(--border)] bg-[var(--bg-canvas)] px-3 py-2 text-[11.5px] space-y-1"
                    >
                      <div className="font-medium text-[var(--text-primary)] flex items-center gap-1.5">
                        <ArrowRight className="w-3 h-3 text-[var(--cobalt)] shrink-0" />
                        <span>{m.question}</span>
                      </div>
                      <p className="text-[var(--text-secondary)] leading-relaxed pl-4.5">
                        {m.answer}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap gap-1.5">
                {PRESET_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => submitQuestion(q)}
                    className="h-7 px-2.5 rounded border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--cobalt)] hover:text-[var(--cobalt)] text-[11px] font-medium text-[var(--text-secondary)] transition-colors"
                  >
                    {q}
                  </button>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  submitQuestion(input);
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask about parity, complexity, HDFC10, security, or load test…"
                  className="flex-1 h-9 px-3 rounded-md border border-[var(--border)] bg-[var(--bg-canvas)] focus:border-[var(--cobalt)] focus:outline-none text-[12px] text-[var(--text-primary)]"
                />
                <button
                  type="submit"
                  className="h-9 px-3.5 rounded-md bg-[var(--btn-primary-bg)] hover:bg-[var(--btn-primary-hover)] text-[var(--btn-primary-text)] text-[12px] font-medium inline-flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Ask</span>
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

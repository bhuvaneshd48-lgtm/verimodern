import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  MessageSquare,
  Play,
  Send,
  X,
} from 'lucide-react';
import type {
  BusinessRule,
  GraphPayload,
  LoadTestResult,
  MetricsResponse,
  PluginConfig,
  UploadModernizeResult,
} from '../types';

interface VeriModernCopilotProps {
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  activeWorkspace: 'upload' | 'shoptwin';
  uploadResult: UploadModernizeResult | null;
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

const SHOPTWIN_QUESTIONS = [
  'How much did efficiency and cost improve?',
  'Prove 100% accuracy',
  'What changed in HDFC10?',
  'How were secrets protected?',
];

const UPLOAD_QUESTIONS = [
  'How much did efficiency and cost improve?',
  'Prove 100% accuracy',
  'What secrets were scrubbed?',
  'What files were migrated?',
];

export const VeriModernCopilot: React.FC<VeriModernCopilotProps> = ({
  open,
  onOpen,
  onClose,
  activeWorkspace,
  uploadResult,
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

  const isUploadMode = activeWorkspace === 'upload' && uploadResult !== null;
  const presetQuestions = isUploadMode ? UPLOAD_QUESTIONS : SHOPTWIN_QUESTIONS;

  useEffect(() => {
    setMessages([]);
    setInput('');
  }, [activeWorkspace, uploadResult?.project_name]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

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
  const legMI = metrics?.static.legacy.maintainability_index ?? null;
  const modMI = metrics?.static.modern.maintainability_index ?? null;
  const legSec = metrics?.static.legacy.security.total_findings ?? null;
  const modSec = metrics?.static.modern.security_findings ?? null;
  const parityPct = graph?.parity_pct ?? metrics?.parity_pct ?? null;
  const mismatches = graph?.mismatch_count ?? metrics?.mismatches ?? 0;

  const shopSpeedup = loadTest ? loadTest.speedup_factor : null;
  const shopEffGainPct =
    loadTest && loadTest.legacy_rps > 0
      ? ((loadTest.modern_rps - loadTest.legacy_rps) / loadTest.legacy_rps) * 100
      : null;
  const shopCostSavingsPct =
    loadTest && loadTest.modern_rps > 0
      ? (1 - loadTest.legacy_rps / loadTest.modern_rps) * 100
      : null;

  const stripAccuracyPct = isUploadMode ? uploadResult.accuracy_pct : parityPct;
  const stripTestsPassed = isUploadMode
    ? uploadResult.tests_passed
    : metrics && parityPct !== null
      ? Math.max(0, metrics.total_tests - mismatches)
      : 0;
  const stripTestsTotal = isUploadMode
    ? uploadResult.tests_total
    : metrics?.total_tests ?? 0;
  const stripSpeedupX = isUploadMode ? uploadResult.speedup_x : shopSpeedup;
  const stripEffGainPct = isUploadMode
    ? uploadResult.efficiency_gain_pct
    : shopEffGainPct;
  const stripCostSavingsPct = isUploadMode
    ? uploadResult.cost_savings_pct
    : shopCostSavingsPct;
  const stripLegCC = isUploadMode ? uploadResult.legacy_cc : legCC;
  const stripModCC = isUploadMode ? uploadResult.modern_cc : modCC;
  const stripLegMI = isUploadMode ? uploadResult.legacy_mi : legMI;
  const stripModMI = isUploadMode ? uploadResult.modern_mi : modMI;
  const stripSecBefore = isUploadMode ? uploadResult.security_before : legSec;
  const stripSecAfter = isUploadMode ? uploadResult.security_after : modSec;

  const ccColor =
    stripLegCC !== null && stripModCC !== null
      ? stripModCC < stripLegCC
        ? 'var(--verified)'
        : stripModCC > stripLegCC
          ? 'var(--warning)'
          : 'var(--text-primary)'
      : 'var(--text-primary)';

  const answerQuestion = (rawQ: string): string => {
    const q = rawQ.trim().toLowerCase();

    if (isUploadMode && uploadResult) {
      const secrets = uploadResult.scrubber_findings.filter(
        (f) => f.category === 'hardcoded_secret'
      );
      const sqli = uploadResult.scrubber_findings.filter(
        (f) => f.category === 'sql_injection'
      );
      const bare = uploadResult.scrubber_findings.filter(
        (f) => f.category === 'bare_except'
      );

      if (q.includes('efficiency') || q.includes('cost') || q.includes('speed') || q.includes('faster')) {
        if (uploadResult.speedup_x !== null && uploadResult.legacy_ms !== null && uploadResult.modern_ms !== null) {
          const eff = uploadResult.efficiency_gain_pct ?? 0;
          const cost = uploadResult.cost_savings_pct ?? 0;
          return `Live ${uploadResult.tests_total}-case run on ${uploadResult.benchmarked_function ?? uploadResult.primary_legacy_file}: ${uploadResult.legacy_ms.toFixed(2)} ms → ${uploadResult.modern_ms.toFixed(2)} ms (${uploadResult.speedup_x.toFixed(2)}× faster, ${eff >= 0 ? '+' : ''}${eff.toFixed(1)}% throughput, ${cost >= 0 ? `-${cost.toFixed(1)}%` : `+${Math.abs(cost).toFixed(1)}%`} compute cost delta). Complexity: ${uploadResult.legacy_cc} → ${uploadResult.modern_cc}.`;
        }
        return `Static refactor finished on ${uploadResult.primary_legacy_file}. Complexity: ${uploadResult.legacy_cc} → ${uploadResult.modern_cc}, maintainability index: ${uploadResult.legacy_mi.toFixed(1)} → ${uploadResult.modern_mi.toFixed(1)}.`;
      }

      if (q.includes('accura') || q.includes('prove') || q.includes('parity') || q.includes('match')) {
        if (uploadResult.accuracy_pct !== null && uploadResult.tests_total > 0) {
          return `${uploadResult.tests_passed}/${uploadResult.tests_total} differential test cases matched (${uploadResult.accuracy_pct.toFixed(1)}%). Syntax check: ${uploadResult.ast_valid ? 'Passed' : 'Failed'}.`;
        }
        return `Syntax check: ${uploadResult.ast_valid ? 'Passed' : 'Failed'}. No matching runnable Python function was detected for differential comparison.`;
      }

      if (q.includes('secret') || q.includes('scrub') || q.includes('key') || q.includes('token')) {
        if (secrets.length === 0) {
          return `No hardcoded secrets were found across ${uploadResult.files.length} file(s).`;
        }
        const summary = secrets
          .slice(0, 4)
          .map((s) => `${s.file}:L${s.line} (${s.redacted_token})`)
          .join(', ');
        return `Redacted ${secrets.length} secret(s) locally: ${summary}${secrets.length > 4 ? '…' : ''}.`;
      }

      if (q.includes('sqli') || q.includes('sql') || q.includes('except') || q.includes('risk') || q.includes('fix')) {
        return `Findings moved from ${uploadResult.security_before} to ${uploadResult.security_after}: ${secrets.length} hardcoded secret(s), ${sqli.length} SQL injection risk(s), ${bare.length} broad exception handler(s).`;
      }

      if (q.includes('file') || q.includes('migrat') || q.includes('zip')) {
        const list = uploadResult.files
          .slice(0, 6)
          .map((f) => f.path)
          .join(', ');
        return `${uploadResult.files.length} file(s) in ${uploadResult.project_name}. Primary backend: ${uploadResult.primary_legacy_file}. Files: ${list}${uploadResult.files.length > 6 ? '…' : ''}.`;
      }

      return `${uploadResult.project_name} (${uploadResult.primary_legacy_file}): complexity ${uploadResult.legacy_cc} → ${uploadResult.modern_cc}, security flaws ${uploadResult.security_before} → ${uploadResult.security_after}, syntax check ${uploadResult.ast_valid ? 'passed' : 'failed'}.`;
    }

    if (q.includes('accura') || q.includes('prove') || q.includes('parity') || q.includes('match')) {
      return `ShopTwin harness checked ${stripTestsPassed}/${stripTestsTotal} payloads (${parityPct !== null ? `${parityPct.toFixed(1)}%` : 'not measured'} match, ${mismatches} active mismatch${mismatches === 1 ? '' : 'es'}).`;
    }

    if (q.includes('efficiency') || q.includes('cost') || q.includes('speed') || q.includes('faster')) {
      if (loadTest) {
        const eff = shopEffGainPct ?? 0;
        const cost = shopCostSavingsPct ?? 0;
        return `ShopTwin measured ${loadTest.modern_rps.toFixed(0)} req/s vs ${loadTest.legacy_rps.toFixed(0)} req/s (${loadTest.speedup_factor.toFixed(2)}× faster, ${eff >= 0 ? '+' : ''}${eff.toFixed(1)}% throughput, ${cost >= 0 ? `-${cost.toFixed(1)}%` : `+${Math.abs(cost).toFixed(1)}%`} compute cost delta) across ${loadTest.total_requests} orders.`;
      }
      return `Run the 1,000-order test to measure live throughput and compute cost delta. Complexity: ${legCC ?? '—'} → ${modCC ?? '—'}.`;
    }

    if (q.includes('hdfc') || q.includes('bank') || q.includes('coupon') || q.includes('changed')) {
      const statusText =
        bankNode?.data.parity_status === 'crimson'
          ? 'currently has an active mismatch'
          : 'matches the legacy output';
      return `BANK_OFFER_03 (HDFC10) ${statusText}. The 10% bank discount applies to after_festive (capped at 1,000.00), not the raw subtotal.`;
    }

    if (q.includes('secret') || q.includes('security') || q.includes('protect')) {
      return `Static scan flagged ${legSec ?? 0} legacy findings and reduced them to ${modSec ?? 0}. PII Redactor plugin is ${plugins.pii_redactor_enabled ? 'enabled' : 'disabled'}.`;
    }

    return `${rules.length} business rules tracked. Parity: ${parityPct !== null ? `${parityPct.toFixed(1)}%` : '—'}. Complexity: ${legCC ?? '—'} → ${modCC ?? '—'}.`;
  };

  const submitQuestion = (question: string) => {
    const trimmed = question.trim();
    if (!trimmed) return;
    setMessages((prev) => [
      ...prev.slice(-4),
      { id: `${Date.now()}-${prev.length}`, question: trimmed, answer: answerQuestion(trimmed) },
    ]);
    setInput('');
  };

  return (
    <>
      {/* Compact floating button positioned cleanly away from primary controls */}
      {!open && (
        <button
          type="button"
          onClick={onOpen}
          aria-label="Open Copilot side panel"
          className="float-shadow fixed bottom-4 right-4 z-40 h-10 px-3.5 rounded-[6px] border border-[var(--border)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] text-[var(--text-primary)] text-[13px] font-medium inline-flex items-center gap-2 transition-colors"
        >
          <MessageSquare className="w-4 h-4 text-[var(--primary)]" />
          <span>Copilot</span>
        </button>
      )}

      {/* Right-side slide-over panel */}
      {open && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/25"
          role="dialog"
          aria-modal="true"
          aria-label="Copilot panel"
          onClick={onClose}
        >
          <aside
            className="float-shadow w-full max-w-[460px] h-full bg-[var(--bg-surface)] border-l border-[var(--border)] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Panel header */}
            <div className="h-14 px-5 border-b border-[var(--border)] flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                {isUploadMode ? (
                  uploadResult.ast_valid ? (
                    <CheckCircle2 className="w-4 h-4 text-[var(--verified)] shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-[var(--risk)] shrink-0" />
                  )
                ) : mismatches > 0 ? (
                  <AlertTriangle className="w-4 h-4 text-[var(--risk)] shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-[var(--verified)] shrink-0" />
                )}
                <h2 className="text-[16px] font-semibold text-[var(--text-primary)] truncate">
                  {isUploadMode
                    ? uploadResult.project_name
                    : 'ShopTwin Copilot'}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Copilot panel"
                className="w-10 h-10 -mr-2 rounded-[6px] hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] inline-flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scrollable body */}
            <div className="flex-1 min-h-0 overflow-y-auto px-5 py-5 space-y-6">
              {/* Compact 4-metric summary (live data only; omit missing) */}
              <div className="grid grid-cols-2 gap-x-6 gap-y-4 pb-5 border-b border-[var(--border)]">
                <div>
                  <div className="text-[13px] text-[var(--text-secondary)]">
                    Accuracy
                  </div>
                  <div className="mt-0.5 font-mono text-[16px] font-semibold text-[var(--text-primary)] tabular-nums">
                    {stripAccuracyPct !== null
                      ? `${stripAccuracyPct.toFixed(1)}%`
                      : 'Not run'}
                  </div>
                  {stripTestsTotal > 0 && (
                    <div className="text-[13px] text-[var(--text-secondary)] tabular-nums">
                      {stripTestsPassed}/{stripTestsTotal} matched
                    </div>
                  )}
                </div>

                <div>
                  <div className="text-[13px] text-[var(--text-secondary)]">
                    Efficiency
                  </div>
                  <div className="mt-0.5 font-mono text-[16px] font-semibold text-[var(--text-primary)] tabular-nums">
                    {stripSpeedupX !== null ? (
                      `${stripSpeedupX.toFixed(2)}× faster`
                    ) : !isUploadMode ? (
                      <button
                        type="button"
                        onClick={onRunLoadTest}
                        disabled={isLoadTesting}
                        className="inline-flex items-center gap-1 text-[13px] font-medium text-[var(--primary)] hover:underline"
                      >
                        {isLoadTesting ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Play className="w-4 h-4" />
                        )}
                        <span>Run 1K test</span>
                      </button>
                    ) : (
                      'Not run'
                    )}
                  </div>
                  {stripEffGainPct !== null && (
                    <div className="text-[13px] text-[var(--text-secondary)] tabular-nums">
                      {stripEffGainPct >= 0 ? '+' : ''}
                      {stripEffGainPct.toFixed(1)}% throughput
                    </div>
                  )}
                </div>

                <div>
                  <div className="text-[13px] text-[var(--text-secondary)]">
                    Complexity
                  </div>
                  <div
                    className="mt-0.5 font-mono text-[16px] font-semibold tabular-nums"
                    style={{ color: ccColor }}
                  >
                    {stripLegCC !== null && stripModCC !== null
                      ? `${stripLegCC} → ${stripModCC}`
                      : '—'}
                  </div>
                  {stripLegMI !== null && stripModMI !== null && (
                    <div className="text-[13px] text-[var(--text-secondary)] tabular-nums">
                      MI {stripLegMI.toFixed(1)} → {stripModMI.toFixed(1)}
                    </div>
                  )}
                </div>

                <div>
                  <div className="text-[13px] text-[var(--text-secondary)]">
                    Compute cost
                  </div>
                  <div
                    className="mt-0.5 font-mono text-[16px] font-semibold tabular-nums"
                    style={{
                      color:
                        stripCostSavingsPct !== null && stripCostSavingsPct > 0
                          ? 'var(--verified)'
                          : 'var(--text-primary)',
                    }}
                  >
                    {stripCostSavingsPct !== null
                      ? `${stripCostSavingsPct >= 0 ? '-' : '+'}${Math.abs(stripCostSavingsPct).toFixed(1)}%`
                      : '—'}
                  </div>
                  {stripSecBefore !== null && stripSecAfter !== null && (
                    <div className="text-[13px] text-[var(--text-secondary)] tabular-nums">
                      {stripSecBefore} → {stripSecAfter} flaws
                    </div>
                  )}
                </div>
              </div>

              {/* Conversation */}
              <div className="space-y-4">
                <h3 className="text-[16px] font-semibold text-[var(--text-primary)]">
                  Ask about this audit
                </h3>

                <div className="flex flex-col gap-1.5 items-start">
                  {presetQuestions.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => submitQuestion(q)}
                      className="min-h-[36px] px-3 py-1.5 rounded-[6px] border border-[var(--border)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] text-left text-[13px] text-[var(--text-primary)] transition-colors"
                    >
                      {q}
                    </button>
                  ))}
                </div>

                {messages.length > 0 && (
                  <div className="space-y-3 pt-2 border-t border-[var(--border)]">
                    {messages.map((m) => (
                      <div key={m.id} className="space-y-1 text-[14px]">
                        <div className="font-medium text-[var(--text-primary)]">
                          {m.question}
                        </div>
                        <p className="text-[var(--text-secondary)] leading-relaxed">
                          {m.answer}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Sticky input footer */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitQuestion(input);
              }}
              className="p-4 border-t border-[var(--border)] bg-[var(--bg-surface)] flex items-center gap-2 shrink-0"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask a question…"
                aria-label="Ask Copilot a question"
                className="flex-1 h-10 px-3 rounded-[6px] border border-[var(--border)] bg-[var(--bg-canvas)] text-[14px] text-[var(--text-primary)]"
              />
              <button
                type="submit"
                aria-label="Send question"
                className="w-10 h-10 rounded-[6px] bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--btn-primary-text)] inline-flex items-center justify-center shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </aside>
        </div>
      )}
    </>
  );
};

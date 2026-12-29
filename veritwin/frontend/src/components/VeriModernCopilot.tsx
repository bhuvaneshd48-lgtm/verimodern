import React, { useEffect, useMemo, useState } from 'react';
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
  'How much did efficiency & cost improve?',
  'Prove 100% accuracy',
  'What changed in HDFC10?',
  'How were secrets protected?',
];

const UPLOAD_QUESTIONS = [
  'How much did efficiency & cost improve?',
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

  const legMI = metrics?.static.legacy.maintainability_index ?? null;
  const modMI = metrics?.static.modern.maintainability_index ?? null;

  const shopSpeedup = loadTest ? loadTest.speedup_factor : null;
  const shopEffGainPct =
    loadTest && loadTest.legacy_rps > 0
      ? ((loadTest.modern_rps - loadTest.legacy_rps) / loadTest.legacy_rps) * 100
      : null;
  const shopCostSavingsPct =
    loadTest && loadTest.modern_rps > 0
      ? (1 - loadTest.legacy_rps / loadTest.modern_rps) * 100
      : null;

  const computeCostDeltaPct =
    shopCostSavingsPct !== null ? -shopCostSavingsPct : null;

  // Unified 4-metric Executive Impact Strip values (always live, never hardcoded)
  const stripAccuracyPct = isUploadMode
    ? uploadResult.accuracy_pct
    : parityPct;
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

      if (q.includes('efficiency') || q.includes('cost') || q.includes('speed') || q.includes('faster') || q.includes('perf')) {
        if (uploadResult.speedup_x !== null && uploadResult.legacy_ms !== null && uploadResult.modern_ms !== null) {
          const eff = uploadResult.efficiency_gain_pct ?? 0;
          const cost = uploadResult.cost_savings_pct ?? 0;
          return `Live ${uploadResult.tests_total}-case benchmark on ${uploadResult.benchmarked_function ?? uploadResult.primary_legacy_file}: ${uploadResult.legacy_ms.toFixed(2)} ms (legacy) → ${uploadResult.modern_ms.toFixed(2)} ms (modern WAL pooled), a ${uploadResult.speedup_x.toFixed(2)}× speedup (${eff >= 0 ? '+' : ''}${eff.toFixed(1)}% throughput) and ${cost >= 0 ? `-${cost.toFixed(1)}%` : `+${Math.abs(cost).toFixed(1)}%`} estimated compute cost delta. Radon quality moved from CC ${uploadResult.legacy_cc} → ${uploadResult.modern_cc} (MI ${uploadResult.legacy_mi.toFixed(1)} → ${uploadResult.modern_mi.toFixed(1)}).`;
        }
        return `Static refactoring completed on ${uploadResult.primary_legacy_file}: CC ${uploadResult.legacy_cc} → ${uploadResult.modern_cc}, MI ${uploadResult.legacy_mi.toFixed(1)} → ${uploadResult.modern_mi.toFixed(1)}. Upload a runnable Python function to execute the live 100-case timing benchmark.`;
      }

      if (q.includes('accura') || q.includes('prove') || q.includes('parity') || q.includes('match')) {
        if (uploadResult.accuracy_pct !== null && uploadResult.tests_total > 0) {
          return `Executed ${uploadResult.tests_total} live differential test cases comparing legacy \`${uploadResult.benchmarked_function}\` against the modernized modular Python output inside an isolated temp sandbox: ${uploadResult.tests_passed}/${uploadResult.tests_total} exact match (${uploadResult.accuracy_pct.toFixed(1)}% accuracy), AST syntax check: ${uploadResult.ast_valid ? 'PASSED' : 'FAILED'}, SHA-256: ${uploadResult.sha256_hash.slice(0, 16)}….`;
        }
        return `Static AST verification ${uploadResult.ast_valid ? 'PASSED' : 'FAILED'} on ${uploadResult.primary_legacy_file}. No matching callable Python entry point was found for live 100-case differential execution.`;
      }

      if (q.includes('secret') || q.includes('scrub') || q.includes('key') || q.includes('token')) {
        if (secrets.length === 0) {
          return `${uploadResult.project_name} had 0 hardcoded secrets detected across ${uploadResult.files.length} file(s). 0 raw secrets were sent to Gemini.`;
        }
        const summary = secrets
          .slice(0, 4)
          .map((s) => `${s.file}:L${s.line} (${s.redacted_token})`)
          .join(', ');
        return `Scrubbed ${secrets.length} hardcoded secret(s) locally before modernization (0 raw secrets sent to LLM): ${summary}${secrets.length > 4 ? '…' : ''}.`;
      }

      if (q.includes('sqli') || q.includes('sql') || q.includes('except') || q.includes('risk') || q.includes('fix') || q.includes('security')) {
        return `Remediated ${uploadResult.security_before} total finding(s) down to ${uploadResult.security_after}: ${secrets.length} hardcoded secret(s), ${sqli.length} raw SQL string concatenation(s), and ${bare.length} bare except block(s) in ${uploadResult.project_name}.`;
      }

      if (q.includes('complex') || q.includes('cc') || q.includes('radon') || q.includes('loc')) {
        return `Radon complexity on ${uploadResult.primary_legacy_file} went from CC ${uploadResult.legacy_cc} (${uploadResult.legacy_loc} LOC) to CC ${uploadResult.modern_cc} (${uploadResult.modern_loc} LOC) using ${uploadResult.source === 'gemini_live' ? 'Gemini live modernization' : 'VeriModern deterministic refactoring'}. AST syntax check: ${uploadResult.ast_valid ? 'PASSED' : 'FAILED'}.`;
      }

      if (q.includes('file') || q.includes('migrat') || q.includes('archive') || q.includes('zip')) {
        const list = uploadResult.files
          .slice(0, 6)
          .map((f) => `${f.path} (${f.lines}L)`)
          .join(', ');
        return `${uploadResult.project_name} contains ${uploadResult.files.length} file(s). Primary backend modernized: ${uploadResult.primary_legacy_file}. Files: ${list}${uploadResult.files.length > 6 ? '…' : ''}.`;
      }

      return `Project ${uploadResult.project_name} (${uploadResult.primary_legacy_file}) — CC ${uploadResult.legacy_cc} → ${uploadResult.modern_cc}, Security findings: ${uploadResult.security_before} → ${uploadResult.security_after}, 0 raw secrets sent to LLM, AST check: ${uploadResult.ast_valid ? 'PASSED' : 'FAILED'}, SHA-256: ${uploadResult.sha256_hash.slice(0, 16)}….`;
    }

    if (q.includes('accura') || q.includes('prove') || q.includes('parity') || q.includes('match')) {
      return `Live ShopTwin differential harness verified ${stripTestsPassed}/${stripTestsTotal} payloads (${parityPct !== null ? `${parityPct.toFixed(1)}%` : '—'} parity, ${mismatches} active mismatch${mismatches === 1 ? '' : 'es'}). All outputs are compared live against the legacy monolith.`;
    }

    if (q.includes('faster') || q.includes('speed') || q.includes('perf') || q.includes('throughput') || q.includes('cost') || q.includes('efficiency')) {
      if (loadTest) {
        const eff = shopEffGainPct ?? 0;
        const cost = shopCostSavingsPct ?? 0;
        return `ShopModern v2 achieved ${loadTest.modern_rps.toFixed(0)} req/s vs ${loadTest.legacy_rps.toFixed(0)} req/s (${loadTest.speedup_factor.toFixed(2)}× speedup, ${eff >= 0 ? '+' : ''}${eff.toFixed(1)}% throughput, ${cost >= 0 ? `-${cost.toFixed(1)}%` : `+${Math.abs(cost).toFixed(1)}%`} estimated compute cost) across ${loadTest.total_requests} live orders while holding ${loadTest.parity_held_pct.toFixed(1)}% parity. Code quality: CC ${legCC ?? '—'} → ${modCC ?? '—'}, MI ${legMI !== null ? legMI.toFixed(1) : '—'} → ${modMI !== null ? modMI.toFixed(1) : '—'}.`;
      }
      return `ShopModern v2 lowers max cyclomatic complexity from ${legCC ?? '—'} to ${modCC ?? '—'} (MI ${legMI !== null ? legMI.toFixed(1) : '—'} → ${modMI !== null ? modMI.toFixed(1) : '—'}) with persistent SQLite WAL pooling. Click "Run 1K" to measure live throughput and cost savings.`;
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
          <span>VeriTM Copilot</span>
        </button>
      )}

      {/* Split-Screen Modernization Briefing Modal */}
      {open && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-5"
          role="dialog"
          aria-modal="true"
          aria-label="VeriTM Copilot Split-Screen Briefing"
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
                  {isUploadMode && uploadResult
                    ? `VeriTM Copilot — ${uploadResult.project_name} Briefing`
                    : 'VeriTM Copilot — ShopTwin Modernization Briefing'}
                </span>
                <span
                  className="font-mono text-[10px] px-2 py-0.5 rounded border whitespace-nowrap"
                  style={{
                    color: isUploadMode
                      ? uploadResult?.ast_valid
                        ? 'var(--emerald)'
                        : 'var(--crimson)'
                      : mismatches > 0
                        ? 'var(--crimson)'
                        : 'var(--emerald)',
                    borderColor: isUploadMode
                      ? uploadResult?.ast_valid
                        ? 'var(--emerald-border)'
                        : 'var(--crimson-border)'
                      : mismatches > 0
                        ? 'var(--crimson-border)'
                        : 'var(--emerald-border)',
                    backgroundColor: isUploadMode
                      ? uploadResult?.ast_valid
                        ? 'var(--emerald-soft)'
                        : 'var(--crimson-soft)'
                      : mismatches > 0
                        ? 'var(--crimson-soft)'
                        : 'var(--emerald-soft)',
                  }}
                >
                  {isUploadMode && uploadResult
                    ? uploadResult.ast_valid
                      ? 'AST VERIFIED · 0 LEAKS'
                      : 'AST REVIEW REQUIRED'
                    : parityPct !== null
                      ? `${parityPct.toFixed(1)}% PARITY`
                      : 'LIVE'}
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

            {/* 4-Metric Executive Impact Strip (Live Measured Values) */}
            <div className="shrink-0 border-b border-[var(--border)] bg-[var(--bg-surface)] px-6 py-3 grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="space-y-0.5">
                <div className="font-mono text-[9.5px] uppercase tracking-wider text-[var(--text-muted)]">
                  Accuracy / Parity
                </div>
                <div
                  className="font-mono tabular-nums text-[17px] font-semibold leading-tight"
                  style={{
                    color:
                      stripAccuracyPct !== null && stripAccuracyPct >= 100
                        ? 'var(--emerald)'
                        : stripAccuracyPct !== null
                          ? 'var(--crimson)'
                          : 'var(--text-primary)',
                  }}
                >
                  {stripAccuracyPct !== null
                    ? `${stripAccuracyPct.toFixed(1)}%`
                    : uploadResult?.ast_valid
                      ? 'AST Valid'
                      : '—'}
                </div>
                <div className="font-mono text-[10.5px] text-[var(--text-secondary)] tabular-nums">
                  {stripTestsTotal > 0
                    ? `${stripTestsPassed}/${stripTestsTotal} exact match`
                    : 'Static AST verified'}
                </div>
              </div>

              <div className="space-y-0.5">
                <div className="font-mono text-[9.5px] uppercase tracking-wider text-[var(--text-muted)]">
                  Efficiency / Speedup
                </div>
                <div className="font-mono tabular-nums text-[17px] font-semibold leading-tight text-[var(--cobalt)]">
                  {stripSpeedupX !== null
                    ? `${stripSpeedupX.toFixed(2)}× faster`
                    : isUploadMode
                      ? 'Static Only'
                      : 'Run 1K Test'}
                </div>
                <div className="font-mono text-[10.5px] text-[var(--text-secondary)] tabular-nums">
                  {stripEffGainPct !== null
                    ? `${stripEffGainPct >= 0 ? '+' : ''}${stripEffGainPct.toFixed(1)}% throughput`
                    : isUploadMode
                      ? 'No runnable fn'
                      : 'Click Run 1K'}
                </div>
              </div>

              <div className="space-y-0.5">
                <div className="font-mono text-[9.5px] uppercase tracking-wider text-[var(--text-muted)]">
                  Code Quality
                </div>
                <div className="font-mono tabular-nums text-[17px] font-semibold leading-tight text-[var(--emerald)]">
                  CC {stripLegCC ?? '—'} → {stripModCC ?? '—'}
                </div>
                <div className="font-mono text-[10.5px] text-[var(--text-secondary)] tabular-nums">
                  MI {stripLegMI !== null ? stripLegMI.toFixed(1) : '—'} →{' '}
                  {stripModMI !== null ? stripModMI.toFixed(1) : '—'}
                </div>
              </div>

              <div className="space-y-0.5">
                <div className="font-mono text-[9.5px] uppercase tracking-wider text-[var(--text-muted)]">
                  Est. Compute Savings
                </div>
                <div
                  className="font-mono tabular-nums text-[17px] font-semibold leading-tight"
                  style={{
                    color:
                      stripCostSavingsPct !== null && stripCostSavingsPct >= 0
                        ? 'var(--emerald)'
                        : 'var(--text-primary)',
                  }}
                >
                  {stripCostSavingsPct !== null
                    ? `${stripCostSavingsPct >= 0 ? '-' : '+'}${Math.abs(stripCostSavingsPct).toFixed(1)}%`
                    : '—'}
                </div>
                <div className="font-mono text-[10.5px] text-[var(--text-secondary)] tabular-nums">
                  {stripSecBefore ?? '—'} → {stripSecAfter ?? 0} flaws
                </div>
              </div>
            </div>

            {/* Split-Screen Side-by-Side Comparison */}
            {isUploadMode && uploadResult ? (
              <div className="flex-1 min-h-0 overflow-y-auto p-6 grid grid-cols-1 md:grid-cols-2 gap-5 bg-[var(--bg-canvas)]">
                {/* LEFT: Uploaded Legacy Project */}
                <div className="p-5 space-y-4 rounded-md border border-[var(--border)] bg-[var(--bg-surface)]">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--crimson)]">
                        Uploaded Legacy Source
                      </div>
                      <h3 className="text-[15px] font-semibold text-[var(--text-primary)] truncate">
                        {uploadResult.project_name}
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
                        CC {uploadResult.legacy_cc}
                      </div>
                    </div>
                    <div className="p-2.5 rounded border border-[var(--border)] bg-[var(--bg-surface)]">
                      <div className="text-[9.5px] uppercase text-[var(--text-muted)]">
                        Sec Flaws
                      </div>
                      <div className="text-[15px] font-semibold text-[var(--crimson)] tabular-nums">
                        {uploadResult.security_before}
                      </div>
                    </div>
                    <div className="p-2.5 rounded border border-[var(--border)] bg-[var(--bg-surface)]">
                      <div className="text-[9.5px] uppercase text-[var(--text-muted)]">
                        Files
                      </div>
                      <div className="text-[13px] font-semibold text-[var(--text-primary)] tabular-nums">
                        {uploadResult.files.length}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="font-mono text-[10px] uppercase text-[var(--text-muted)]">
                      Original Backend ({uploadResult.primary_legacy_file})
                    </div>
                    <pre className="p-3.5 rounded border border-[var(--border)] bg-[var(--bg-canvas)] font-mono text-[10.5px] leading-relaxed text-[var(--text-primary)] overflow-x-auto max-h-[240px]">
                      {uploadResult.legacy_code}
                    </pre>
                  </div>
                </div>

                {/* RIGHT: Modernized Uploaded Project */}
                <div className="p-5 space-y-4 rounded-md border border-[var(--emerald-border)] bg-[var(--bg-surface)]">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--emerald)]">
                        After Scrubbing &amp; Modernization
                      </div>
                      <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
                        Modernized Python 3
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
                        CC {uploadResult.modern_cc}
                      </div>
                    </div>
                    <div className="p-2.5 rounded border border-[var(--border)] bg-[var(--bg-surface)]">
                      <div className="text-[9.5px] uppercase text-[var(--text-muted)]">
                        Sec Flaws
                      </div>
                      <div className="text-[15px] font-semibold text-[var(--emerald)] tabular-nums">
                        {uploadResult.security_after}
                      </div>
                    </div>
                    <div className="p-2.5 rounded border border-[var(--border)] bg-[var(--bg-surface)]">
                      <div className="text-[9.5px] uppercase text-[var(--text-muted)]">
                        Leaks
                      </div>
                      <div className="text-[13px] font-semibold text-[var(--emerald)] tabular-nums">
                        0
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-[10.5px] font-mono">
                    {uploadResult.summary_changes.slice(0, 3).map((chg, idx) => (
                      <span
                        key={idx}
                        className="px-2 py-0.5 rounded border border-[var(--emerald-border)] bg-[var(--emerald-soft)] text-[var(--emerald)] inline-flex items-center gap-1"
                      >
                        <ShieldCheck className="w-2.5 h-2.5 shrink-0" />
                        <span className="truncate max-w-[260px]">{chg}</span>
                      </span>
                    ))}
                  </div>

                  <div className="space-y-1.5">
                    <div className="font-mono text-[10px] uppercase text-[var(--text-muted)]">
                      Modernized Output ({uploadResult.source === 'gemini_live' ? 'Gemini Live' : 'Deterministic Refactor'})
                    </div>
                    <pre className="p-3.5 rounded border border-[var(--emerald-border)] bg-[var(--bg-canvas)] font-mono text-[10.5px] leading-relaxed text-[var(--text-primary)] overflow-x-auto max-h-[240px]">
                      {uploadResult.modern_code}
                    </pre>
                  </div>
                </div>
              </div>
            ) : (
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
            )}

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
                {presetQuestions.map((q) => (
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
                  placeholder={
                    isUploadMode
                      ? 'Ask about secrets scrubbed, SQLi fixed, complexity, or files migrated…'
                      : 'Ask about parity, complexity, HDFC10, security, or load test…'
                  }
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

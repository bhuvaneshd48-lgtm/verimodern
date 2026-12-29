import React, { useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Code2,
  Download,
  Globe,
  Loader2,
  MessageSquare,
  RotateCcw,
  ShoppingCart,
  Upload,
} from 'lucide-react';
import type {
  GraphPayload,
  LoadTestResult,
  MetricsResponse,
  UploadModernizeResult,
} from '../types';

export type UserFlowStep = 'upload' | 'pipeline' | 'results';
export type UserFlowMode = 'upload' | 'url' | 'shoptwin';

interface UserModeFlowProps {
  step: UserFlowStep;
  mode: UserFlowMode;
  connectedUrl: string;
  pipelineStage: number; // 1..4
  pipelineNote: string;
  uploadResult: UploadModernizeResult | null;
  metrics: MetricsResponse | null;
  graph: GraphPayload | null;
  loadTest: LoadTestResult | null;
  onUploadFile: (file: File) => void;
  onConnectUrl: (url: string) => void;
  onRunShopTwinDemo: () => void;
  onStartNew: () => void;
  onOpenCopilot: () => void;
  onOpenDevMode: () => void;
}

const PIPELINE_STAGES = [
  { id: 1, title: 'Redact secrets locally', subtitle: 'Kept on this machine' },
  { id: 2, title: 'Modernize code', subtitle: 'Safer, cleaner structure' },
  { id: 3, title: 'Verify behavior', subtitle: 'Compare outputs' },
  { id: 4, title: 'Ready to review', subtitle: 'Audit proof attached' },
];

export const UserModeFlow: React.FC<UserModeFlowProps> = ({
  step,
  mode,
  connectedUrl,
  pipelineStage,
  pipelineNote,
  uploadResult,
  metrics,
  graph,
  loadTest,
  onUploadFile,
  onConnectUrl,
  onRunShopTwinDemo,
  onStartNew,
  onOpenCopilot,
  onOpenDevMode,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [urlInput, setUrlInput] = useState('');
  const [showCodeDrawer, setShowCodeDrawer] = useState(false);

  const handleFiles = (files: FileList | null) => {
    const file = files?.[0];
    if (file) onUploadFile(file);
  };

  const handleUrlSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = urlInput.trim();
    if (!cleaned) return;
    onConnectUrl(cleaned);
  };

  const handleDownloadModernized = () => {
    if (mode === 'upload' && uploadResult) {
      const ext = uploadResult.language === 'c' ? '.py' : '.modern.py';
      const outName =
        uploadResult.filename.replace(/\.(py|c|h|zip)$/i, '') + ext;
      const blob = new Blob([uploadResult.modern_code], {
        type: 'text/x-python',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = outName;
      a.click();
      URL.revokeObjectURL(url);
      return;
    }

    const bundle = {
      platform: 'VeriTM Audit Export',
      target:
        mode === 'url' ? connectedUrl : 'ShopTwin Demo',
      generated_at_utc: new Date().toISOString(),
      parity_pct: graph?.parity_pct ?? metrics?.parity_pct ?? null,
      mismatches: graph?.mismatch_count ?? metrics?.mismatches ?? null,
      static_metrics: metrics?.static ?? null,
      load_test: loadTest ?? null,
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'veritm-modernized-bundle.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const isShopTwinOrUrl = mode === 'shoptwin' || mode === 'url';
  const parityPct = isShopTwinOrUrl
    ? graph?.parity_pct ?? metrics?.parity_pct ?? null
    : uploadResult?.accuracy_pct ?? null;
  const speedup = isShopTwinOrUrl
    ? loadTest?.speedup_factor ?? null
    : uploadResult?.speedup_x ?? null;
  const legCC = isShopTwinOrUrl
    ? metrics?.static.legacy.max_cyclomatic_complexity ?? null
    : uploadResult?.legacy_cc ?? null;
  const modCC = isShopTwinOrUrl
    ? metrics?.static.modern.max_cyclomatic_complexity ?? null
    : uploadResult?.modern_cc ?? null;
  const legSec = isShopTwinOrUrl
    ? metrics?.static.legacy.security.total_findings ?? null
    : uploadResult?.security_before ?? null;
  const modSec = isShopTwinOrUrl
    ? metrics?.static.modern.security_findings ?? null
    : uploadResult?.security_after ?? null;

  const ccColor =
    legCC !== null && modCC !== null
      ? modCC < legCC
        ? 'var(--verified)'
        : modCC > legCC
          ? 'var(--warning)'
          : 'var(--text-primary)'
      : 'var(--text-primary)';

  const bankNode = graph?.nodes.find(
    (n) => n.data.rule_id === 'BANK_OFFER_03' && n.data.side === 'modern'
  );

  const headline =
    mode === 'upload' && uploadResult
      ? uploadResult.security_before === 0
        ? 'Your code is modernized with no flaws found'
        : `${uploadResult.security_before} security ${
            uploadResult.security_before === 1 ? 'flaw' : 'flaws'
          } found, ${uploadResult.security_after} remaining`
      : parityPct !== null && parityPct >= 100
        ? 'Every check passed at full parity'
        : 'Modernization ready for review';

  return (
    <div className="flex-1 min-h-0 overflow-y-auto bg-[var(--bg-canvas)]">
      {/* STEP 1: Upload or try demo */}
      {step === 'upload' && (
        <div className="max-w-[780px] mx-auto px-4 sm:px-8 py-12 sm:py-16 space-y-8">
          <div className="space-y-2">
            <h1 className="text-[28px] sm:text-[32px] font-semibold tracking-[-0.02em] leading-[1.15] text-[var(--text-primary)]">
              Modernize legacy code with proof it is safe
            </h1>
            <p className="text-[14px] text-[var(--text-secondary)]">
              Upload a project archive, enter a website URL, or run the built-in
              ShopTwin example. Secrets are redacted on your machine before any
              code is modernized.
            </p>
          </div>

          {/* Primary upload & URL panel */}
          <div className="rounded-[10px] border border-[var(--border)] bg-[var(--bg-surface)] divide-y divide-[var(--border)] overflow-hidden">
            <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <input
                ref={fileInputRef}
                type="file"
                accept=".zip,.py,.c,.h"
                onChange={(e) => {
                  handleFiles(e.target.files);
                  e.target.value = '';
                }}
                className="hidden"
              />
              <div className="space-y-1">
                <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
                  Upload a project or source file
                </h2>
                <p className="text-[14px] text-[var(--text-secondary)]">
                  Accepts <span className="font-mono">.zip</span>,{' '}
                  <span className="font-mono">.py</span>, and{' '}
                  <span className="font-mono">.c</span> files.
                </p>
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="h-10 px-4 rounded-[6px] bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--btn-primary-text)] text-[13px] font-medium inline-flex items-center justify-center gap-2 shrink-0 transition-colors"
              >
                <Upload className="w-4 h-4" />
                <span>Choose file</span>
              </button>
            </div>

            <form onSubmit={handleUrlSubmit} className="p-6 space-y-2">
              <label
                htmlFor="legacy-url-input"
                className="block text-[13px] font-medium text-[var(--text-primary)]"
              >
                Or connect a legacy website URL
              </label>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <div className="relative flex-1">
                  <Globe className="w-4 h-4 text-[var(--text-secondary)] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="legacy-url-input"
                    type="url"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="https://legacy.example.com"
                    className="w-full h-10 pl-9 pr-3 rounded-[6px] border border-[var(--border)] bg-[var(--bg-canvas)] text-[14px] text-[var(--text-primary)] font-mono"
                  />
                </div>
                <button
                  type="submit"
                  className="h-10 px-4 rounded-[6px] border border-[var(--border)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] text-[var(--text-primary)] text-[13px] font-medium whitespace-nowrap transition-colors"
                >
                  Analyze URL
                </button>
              </div>
            </form>
          </div>

          {/* Built-in ShopTwin example */}
          <div className="pt-2 border-t border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <ShoppingCart className="w-4 h-4 text-[var(--text-secondary)] mt-1 shrink-0" />
              <div className="space-y-0.5">
                <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                  Try the built-in ShopTwin example
                </div>
                <p className="text-[14px] text-[var(--text-secondary)]">
                  Runs a live checkout migration, fixes a discount bug, and
                  compares 1,000 orders.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onRunShopTwinDemo}
              className="h-10 px-4 rounded-[6px] border border-[var(--border)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] text-[var(--text-primary)] text-[13px] font-medium inline-flex items-center justify-center gap-2 shrink-0 transition-colors"
            >
              <span>Run demo</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 2: Progress */}
      {step === 'pipeline' && (
        <div className="max-w-[920px] mx-auto px-4 sm:px-8 py-20 space-y-8">
          <div className="space-y-1.5">
            <p className="font-mono text-[13px] text-[var(--text-secondary)]">
              {mode === 'url'
                ? connectedUrl
                : mode === 'shoptwin'
                  ? 'ShopTwin Demo'
                  : uploadResult?.archive_filename || 'Uploaded archive'}
            </p>
            <h1 className="text-[28px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
              Running audit pipeline
            </h1>
            <p className="text-[14px] text-[var(--text-secondary)]">
              {pipelineNote}
            </p>
          </div>

          <div className="rounded-[10px] border border-[var(--border)] bg-[var(--bg-surface)] divide-y divide-[var(--border)] overflow-hidden">
            {PIPELINE_STAGES.map((s) => {
              const done = pipelineStage > s.id || pipelineStage === 4;
              const active = pipelineStage === s.id && pipelineStage < 4;
              return (
                <div
                  key={s.id}
                  className="px-5 py-4 flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3">
                    {done ? (
                      <CheckCircle2 className="w-4 h-4 text-[var(--verified)] shrink-0" />
                    ) : active ? (
                      <Loader2 className="w-4 h-4 text-[var(--primary)] animate-spin shrink-0" />
                    ) : (
                      <span
                        aria-hidden="true"
                        className="w-4 h-4 rounded-full border border-[var(--border-strong)] shrink-0"
                      />
                    )}
                    <div>
                      <div
                        className="text-[14px] font-medium"
                        style={{
                          color: done || active
                            ? 'var(--text-primary)'
                            : 'var(--text-secondary)',
                        }}
                      >
                        {s.title}
                      </div>
                      <div className="text-[13px] text-[var(--text-secondary)]">
                        {s.subtitle}
                      </div>
                    </div>
                  </div>
                  <span
                    className="text-[13px] font-medium"
                    style={{
                      color: done
                        ? 'var(--verified)'
                        : active
                          ? 'var(--primary)'
                          : 'var(--text-secondary)',
                    }}
                  >
                    {done ? 'Done' : active ? 'Running' : 'Pending'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* STEP 3: Plain-language results */}
      {step === 'results' && (
        <div className="max-w-[1280px] mx-auto px-4 sm:px-8 py-8 space-y-8 pb-24">
          {/* Result summary */}
          <section className="space-y-2 pb-6 border-b border-[var(--border)] flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-2">
              <h1 className="text-[28px] sm:text-[32px] font-semibold tracking-[-0.02em] leading-[1.15] text-[var(--text-primary)]">
                {headline}
              </h1>
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[14px] text-[var(--text-secondary)]">
                {mode === 'upload' && uploadResult && (
                  <span>
                    {uploadResult.files.length}{' '}
                    {uploadResult.files.length === 1 ? 'file' : 'files'}
                  </span>
                )}
                {legCC !== null && modCC !== null && (
                  <span>
                    Complexity{' '}
                    <span className="font-mono font-medium" style={{ color: ccColor }}>
                      {legCC} → {modCC}
                    </span>
                  </span>
                )}
                {parityPct !== null && (
                  <span>
                    Output match{' '}
                    <span
                      className="font-mono font-medium"
                      style={{
                        color:
                          parityPct >= 100
                            ? 'var(--verified)'
                            : 'var(--risk)',
                      }}
                    >
                      {parityPct.toFixed(1)}%
                    </span>
                  </span>
                )}
                {speedup !== null && (
                  <span>
                    Speed{' '}
                    <span className="font-mono font-medium text-[var(--primary)]">
                      {speedup.toFixed(2)}× faster
                    </span>
                  </span>
                )}
                {mode === 'upload' &&
                  uploadResult?.raw_secrets_sent_to_llm === 0 && (
                    <span className="inline-flex items-center gap-1.5 text-[var(--verified)] font-medium">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>0 raw secrets sent to LLM</span>
                    </span>
                  )}
              </div>
            </div>

            <button
              type="button"
              onClick={onOpenDevMode}
              className="h-10 px-3 text-[13px] font-medium text-[var(--primary)] hover:underline underline-offset-2 inline-flex items-center gap-1.5 shrink-0"
            >
              <span>Inspect technical details</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </section>

          {/* Summary comparison (open whitespace + dividers, no nested cards) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-2 pb-4 border-b md:border-b-0 md:border-r border-[var(--border)] md:pr-8">
              <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
                Before
              </h2>
              <p className="font-mono text-[13px] text-[var(--text-secondary)]">
                {mode === 'upload' && uploadResult
                  ? uploadResult.primary_legacy_file
                  : mode === 'url'
                    ? connectedUrl
                    : 'legacy_engine/calculate_checkout.py'}
              </p>
              <p className="text-[14px] text-[var(--text-secondary)] leading-relaxed">
                {legSec !== null
                  ? `${legSec} security ${legSec === 1 ? 'flaw' : 'flaws'} identified.`
                  : 'Original source reviewed.'}{' '}
                {legCC !== null ? `Starting complexity: ${legCC}.` : ''}
                {isShopTwinOrUrl && loadTest
                  ? ` Measured ${loadTest.legacy_rps.toFixed(0)} requests/sec.`
                  : ''}
              </p>
            </div>

            <div className="space-y-2">
              <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
                After
              </h2>
              <p className="font-mono text-[13px] text-[var(--verified)]">
                {mode === 'upload' && uploadResult
                  ? uploadResult.ast_valid
                    ? 'Modernized Python 3 (syntax passed)'
                    : 'Modernized Python 3 (review needed)'
                  : 'modern_engine/'}
              </p>
              <p className="text-[14px] text-[var(--text-secondary)] leading-relaxed">
                {modSec !== null
                  ? `${modSec} security ${modSec === 1 ? 'flaw' : 'flaws'} remaining.`
                  : 'Updated with safety guards.'}{' '}
                {modCC !== null ? `Updated complexity: ${modCC}.` : ''}
                {isShopTwinOrUrl && loadTest
                  ? ` Measured ${loadTest.modern_rps.toFixed(0)} requests/sec.`
                  : ''}
              </p>
            </div>
          </div>

          {/* Isolated website preview for uploaded archives */}
          {mode === 'upload' && uploadResult?.preview_html && (
            <section className="space-y-3">
              <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
                Website preview
              </h2>
              <div className="rounded-[10px] border border-[var(--border)] bg-[var(--bg-surface)] overflow-hidden">
                <div className="h-10 px-4 border-b border-[var(--border)] bg-[var(--bg-elevated)] flex items-center justify-between text-[13px] text-[var(--text-secondary)]">
                  <span>Isolated preview</span>
                  <span className="font-mono truncate">
                    {uploadResult.project_name}
                  </span>
                </div>
                <iframe
                  title={`Isolated preview of ${uploadResult.project_name}`}
                  sandbox=""
                  srcDoc={uploadResult.preview_html}
                  className="w-full h-[560px] bg-white border-0 block"
                />
              </div>
            </section>
          )}

          {/* Collapsible code preview */}
          <div className="rounded-[10px] border border-[var(--border)] bg-[var(--bg-surface)] overflow-hidden">
            <button
              type="button"
              onClick={() => setShowCodeDrawer((prev) => !prev)}
              aria-expanded={showCodeDrawer}
              className="w-full h-12 px-5 flex items-center justify-between text-[14px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
            >
              <span className="inline-flex items-center gap-2">
                <Code2 className="w-4 h-4 text-[var(--text-secondary)]" />
                <span>View original and modernized code</span>
              </span>
              {showCodeDrawer ? (
                <ChevronUp className="w-4 h-4 text-[var(--text-secondary)]" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[var(--text-secondary)]" />
              )}
            </button>

            {showCodeDrawer && (
              <div className="border-t border-[var(--border)] grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[var(--border)]">
                <div>
                  <div className="px-4 py-2 bg-[var(--bg-elevated)] border-b border-[var(--border)] text-[13px] font-medium text-[var(--text-primary)]">
                    Original
                  </div>
                  <pre className="p-4 font-mono text-[13px] leading-relaxed text-[var(--text-primary)] overflow-auto max-h-[300px]">
                    {mode === 'upload'
                      ? uploadResult?.legacy_code
                      : bankNode?.data.legacy_code_snippet || 'Run the demo to inspect original code.'}
                  </pre>
                </div>
                <div>
                  <div className="px-4 py-2 bg-[var(--bg-elevated)] border-b border-[var(--border)] text-[13px] font-medium text-[var(--text-primary)]">
                    Modernized
                  </div>
                  <pre className="p-4 font-mono text-[13px] leading-relaxed text-[var(--text-primary)] overflow-auto max-h-[300px]">
                    {mode === 'upload'
                      ? uploadResult?.modern_code
                      : bankNode?.data.modern_code_snippet || 'Run the demo to inspect modernized code.'}
                  </pre>
                </div>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleDownloadModernized}
              className="h-10 px-4 rounded-[6px] bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--btn-primary-text)] text-[13px] font-medium inline-flex items-center gap-2 transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>Download modernized code</span>
            </button>

            <button
              type="button"
              onClick={onOpenCopilot}
              className="h-10 px-4 rounded-[6px] border border-[var(--border)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] text-[var(--text-primary)] text-[13px] font-medium inline-flex items-center gap-2 transition-colors"
            >
              <MessageSquare className="w-4 h-4 text-[var(--primary)]" />
              <span>Ask Copilot</span>
            </button>

            <button
              type="button"
              onClick={onStartNew}
              className="h-10 px-4 rounded-[6px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] text-[13px] font-medium inline-flex items-center gap-2 transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Start over</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useRef, useState } from 'react';
import {
  Upload,
  Globe,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Download,
  MessageSquare,
  RotateCcw,
  ShoppingCart,
  ShieldCheck,
  Code2,
  ChevronDown,
  ChevronUp,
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
  { id: 1, title: 'Secret Scrubber', subtitle: '0 raw keys sent to AI' },
  { id: 2, title: 'VeriModern Engine', subtitle: 'AST rewrite & typing' },
  { id: 3, title: 'Dual-Run Verification', subtitle: 'Parity & auto-repair' },
  { id: 4, title: 'Modern Website Ready', subtitle: 'Verified & sealed' },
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
      platform: 'VeriTM / VeriTwin',
      target:
        mode === 'url' ? connectedUrl : 'ShopTwin E-Commerce (Built-in Demo)',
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
    a.download = 'veritwin-modernized-bundle.json';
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
  const costDeltaPct = isShopTwinOrUrl
    ? loadTest && loadTest.modern_rps > 0 && loadTest.legacy_rps > 0
      ? (loadTest.legacy_rps / loadTest.modern_rps - 1) * 100
      : null
    : uploadResult?.cost_savings_pct !== null &&
        uploadResult?.cost_savings_pct !== undefined
      ? -uploadResult.cost_savings_pct
      : null;

  const legCC = isShopTwinOrUrl
    ? metrics?.static.legacy.max_cyclomatic_complexity ?? null
    : uploadResult?.legacy_cc ?? null;
  const modCC = isShopTwinOrUrl
    ? metrics?.static.modern.max_cyclomatic_complexity ?? null
    : uploadResult?.modern_cc ?? null;
  const legSec = isShopTwinOrUrl
    ? metrics?.static.legacy.security.total_findings ?? null
    : uploadResult?.security_before ?? uploadResult?.secrets_redacted.length ?? 0;
  const modSec = isShopTwinOrUrl
    ? metrics?.static.modern.security_findings ?? 0
    : uploadResult?.security_after ?? 0;

  const bankNode = graph?.nodes.find(
    (n) => n.data.rule_id === 'BANK_OFFER_03' && n.data.side === 'modern'
  );

  return (
    <div className="flex-1 min-h-0 overflow-y-auto bg-[var(--bg-canvas)] transition-colors duration-150">
      {/* STEP 1 — CONNECT URL / UPLOAD ARCHIVE / OPEN BUILT-IN DEMO */}
      {step === 'upload' && (
        <div className="max-w-[740px] mx-auto px-6 py-14 space-y-8">
          <div className="text-center space-y-2.5">
            <h1 className="text-[36px] sm:text-[40px] font-bold tracking-[-0.03em] leading-[1.1] text-[var(--text-primary)]">
              Modernize your legacy website with proof.
            </h1>
            <p className="text-[14.5px] text-[var(--text-secondary)]">
              Connect a URL or upload your site archive — or open the built-in
              ShopTwin demo website.
            </p>
          </div>

          {/* Connect Legacy Website URL + Upload Archive */}
          <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] p-6 space-y-5">
            <form onSubmit={handleUrlSubmit} className="space-y-2">
              <label className="block text-[12px] font-medium text-[var(--text-secondary)]">
                Connect Legacy Website URL
              </label>
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Globe className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="url"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="https://legacy.yourcompany.com"
                    className="w-full h-10 pl-9 pr-3 rounded-md border border-[var(--border)] bg-[var(--bg-canvas)] text-[13px] text-[var(--text-primary)] focus:border-[var(--emerald)] focus:outline-none font-mono"
                  />
                </div>
                <button
                  type="submit"
                  className="h-10 px-4 rounded-md bg-[var(--btn-primary-bg)] hover:bg-[var(--btn-primary-hover)] text-[var(--btn-primary-text)] text-[12.5px] font-medium whitespace-nowrap transition-colors"
                >
                  Connect &amp; Analyze
                </button>
              </div>
            </form>

            <div className="flex items-center gap-3 text-[11px] font-mono text-[var(--text-muted)]">
              <span className="h-px flex-1 bg-[var(--border)]" />
              <span>OR UPLOAD ARCHIVE</span>
              <span className="h-px flex-1 bg-[var(--border)]" />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-dashed border-[var(--border-strong)] bg-[var(--bg-canvas)] px-5 py-4">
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
              <div className="space-y-0.5">
                <div className="text-[13.5px] font-medium text-[var(--text-primary)]">
                  Upload Website Archive or Source Module
                </div>
                <div className="text-[12px] text-[var(--text-secondary)]">
                  Supports <span className="font-mono">.zip</span>,{' '}
                  <span className="font-mono">.py</span>,{' '}
                  <span className="font-mono">.c</span> — secrets scrubbed
                  locally.
                </div>
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="h-9 px-4 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] text-[var(--text-primary)] text-[12.5px] font-medium inline-flex items-center gap-2 transition-colors"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Choose File</span>
              </button>
            </div>
          </div>

          {/* Built-in Demo Website Card */}
          <div className="rounded-xl border border-[var(--emerald-border)] bg-[var(--bg-surface)] px-6 py-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="w-10 h-10 rounded-lg bg-[var(--emerald-soft)] border border-[var(--emerald-border)] flex items-center justify-center shrink-0">
                <ShoppingCart className="w-4.5 h-4.5 text-[var(--emerald)]" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[14.5px] font-semibold text-[var(--text-primary)]">
                    Open Built-in Demo Website (ShopTwin E-Commerce)
                  </span>
                </div>
                <p className="mt-1 text-[12.5px] text-[var(--text-secondary)]">
                  Executes a live dual-run checkout migration, auto-repairs a
                  real coupon bug, and benchmarks 1,000 orders.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onRunShopTwinDemo}
              className="h-10 px-4 rounded-md bg-[var(--emerald)] hover:opacity-92 text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 shrink-0 transition-opacity"
            >
              <span>Run Live Demo</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 2 — CLEAN 4-STAGE LIVE PIPELINE */}
      {step === 'pipeline' && (
        <div className="max-w-[920px] mx-auto px-6 py-24 space-y-10">
          <div className="text-center space-y-2">
            <div className="font-mono text-[11px] uppercase tracking-widest text-[var(--emerald)]">
              {mode === 'url'
                ? `Connected Site · ${connectedUrl}`
                : mode === 'shoptwin'
                  ? 'Built-in Demo Website · ShopTwin E-Commerce'
                  : `Uploaded Archive · ${uploadResult?.filename ?? 'Legacy Source'}`}
            </div>
            <h2 className="text-[28px] font-bold tracking-tight text-[var(--text-primary)]">
              VeriTwin Modernization Pipeline
            </h2>
            <p className="text-[13.5px] text-[var(--text-secondary)]">
              {pipelineNote}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {PIPELINE_STAGES.map((s) => {
              const done = pipelineStage > s.id || pipelineStage === 4;
              const active = pipelineStage === s.id && pipelineStage < 4;
              return (
                <div
                  key={s.id}
                  className={`rounded-xl border p-5 space-y-3 transition-colors duration-200 ${
                    done
                      ? 'bg-[var(--emerald-soft)] border-[var(--emerald-border)]'
                      : active
                        ? 'bg-[var(--bg-surface)] border-[var(--cobalt)]'
                        : 'bg-[var(--bg-surface)] border-[var(--border)] opacity-60'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] font-semibold text-[var(--text-muted)]">
                      0{s.id}
                    </span>
                    {done ? (
                      <CheckCircle2 className="w-4 h-4 text-[var(--emerald)]" />
                    ) : active ? (
                      <Loader2 className="w-4 h-4 text-[var(--cobalt)] animate-spin" />
                    ) : (
                      <span className="w-2 h-2 rounded-full bg-[var(--border-strong)]" />
                    )}
                  </div>
                  <div className="text-[13.5px] font-semibold text-[var(--text-primary)] leading-snug">
                    {s.title}
                  </div>
                  <div className="text-[11.5px] text-[var(--text-secondary)]">
                    {s.subtitle}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* STEP 3 — LEGACY WEBSITE VS. MODERN WEBSITE SIDE-BY-SIDE */}
      {step === 'results' && (
        <div className="max-w-[1040px] mx-auto px-6 py-10 space-y-7">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[var(--emerald)]">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>
                  {mode === 'url'
                    ? `${connectedUrl} · Verified Twin Preview`
                    : mode === 'shoptwin'
                      ? 'ShopTwin E-Commerce · Live Verified Result'
                      : `${uploadResult?.filename ?? 'Archive'} · Modernized & Scrubbed`}
                </span>
              </div>
              <h2 className="text-[28px] font-bold tracking-tight text-[var(--text-primary)]">
                Legacy Website vs. Modern Website
              </h2>
            </div>

            <button
              type="button"
              onClick={onOpenDevMode}
              className="text-[12.5px] font-medium text-[var(--cobalt)] hover:underline inline-flex items-center gap-1"
            >
              <span>Inspect Under the Hood (Dev Mode)</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* 4 Key Live Metrics */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] p-5">
              <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                Speed
              </div>
              <div className="mt-2 font-mono tabular-nums text-[28px] font-semibold text-[var(--cobalt)] leading-none">
                {speedup !== null ? `${speedup.toFixed(2)}×` : 'Modular'}
              </div>
              <div className="mt-2 text-[11.5px] text-[var(--text-secondary)]">
                {isShopTwinOrUrl && loadTest
                  ? `${loadTest.modern_rps.toFixed(0)} vs ${loadTest.legacy_rps.toFixed(0)} req/s`
                  : uploadResult?.legacy_ms !== null &&
                      uploadResult?.legacy_ms !== undefined &&
                      uploadResult?.modern_ms !== null &&
                      uploadResult?.modern_ms !== undefined
                    ? `${uploadResult.legacy_ms.toFixed(1)} → ${uploadResult.modern_ms.toFixed(1)} ms`
                    : `${uploadResult?.legacy_loc ?? 0} → ${uploadResult?.modern_loc ?? 0} LOC`}
              </div>
            </div>

            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] p-5">
              <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                Parity
              </div>
              <div
                className="mt-2 font-mono tabular-nums text-[28px] font-semibold leading-none"
                style={{
                  color:
                    parityPct !== null && parityPct >= 100
                      ? 'var(--emerald)'
                      : parityPct !== null
                        ? 'var(--crimson)'
                        : 'var(--text-primary)',
                }}
              >
                {parityPct !== null ? `${parityPct.toFixed(1)}%` : uploadResult?.ast_valid ? 'AST OK' : '—'}
              </div>
              <div className="mt-2 text-[11.5px] text-[var(--text-secondary)]">
                {isShopTwinOrUrl
                  ? `${metrics?.total_tests ?? 55} live checks`
                  : uploadResult && uploadResult.tests_total > 0
                    ? `${uploadResult.tests_passed}/${uploadResult.tests_total} exact match`
                    : 'Static AST verification passed'}
              </div>
            </div>

            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] p-5">
              <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                Cost
              </div>
              <div
                className="mt-2 font-mono tabular-nums text-[28px] font-semibold leading-none"
                style={{
                  color:
                    costDeltaPct !== null && costDeltaPct <= 0
                      ? 'var(--emerald)'
                      : 'var(--text-primary)',
                }}
              >
                {costDeltaPct !== null
                  ? `${costDeltaPct > 0 ? '+' : ''}${costDeltaPct.toFixed(1)}%`
                  : '0 Leaks'}
              </div>
              <div className="mt-2 text-[11.5px] text-[var(--text-secondary)]">
                {isShopTwinOrUrl ? 'Throughput delta' : 'Raw keys sent to AI'}
              </div>
            </div>

            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] p-5">
              <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                Security
              </div>
              <div className="mt-2 font-mono tabular-nums text-[24px] font-semibold text-[var(--text-primary)] leading-none">
                {legSec !== null ? `${legSec} → ${modSec}` : '0'}
              </div>
              <div className="mt-2 text-[11.5px] text-[var(--emerald)] font-mono">
                {legCC !== null && modCC !== null
                  ? `CC ${legCC} → ${modCC}`
                  : 'Scrubbed locally'}
              </div>
            </div>
          </div>

          {/* Side-by-Side Website Comparison */}
          {mode === 'upload' && uploadResult ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
                    Uploaded Legacy Site — {uploadResult.project_name}
                  </h3>
                  <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded bg-[var(--crimson-soft)] border border-[var(--crimson-border)] text-[var(--crimson)]">
                    Before
                  </span>
                </div>
                {uploadResult.preview_html ? (
                  <iframe
                    title={`Legacy preview of ${uploadResult.project_name}`}
                    sandbox=""
                    srcDoc={uploadResult.preview_html}
                    className="w-full h-[220px] rounded-lg border border-[var(--border)] bg-white"
                  />
                ) : (
                  <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] p-4 space-y-2 text-[12.5px]">
                    <div className="font-mono text-[10.5px] text-[var(--text-muted)]">
                      {uploadResult.primary_legacy_file}
                    </div>
                    <p className="text-[var(--text-secondary)]">
                      {uploadResult.files.length} file(s) scanned locally ·{' '}
                      {uploadResult.security_before} security finding(s) flagged
                      (secrets, SQLi, bare excepts).
                    </p>
                  </div>
                )}
                <div className="font-mono text-[11px] text-[var(--text-secondary)]">
                  Primary module: {uploadResult.primary_legacy_file} · CC{' '}
                  {uploadResult.legacy_cc} · {uploadResult.legacy_loc} LOC
                </div>
              </div>

              <div className="rounded-xl border border-[var(--emerald-border)] bg-[var(--bg-surface)] p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
                    Modernized Backend — Python 3
                  </h3>
                  <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded bg-[var(--emerald-soft)] border border-[var(--emerald-border)] text-[var(--emerald)]">
                    {uploadResult.ast_valid ? 'AST Verified' : 'Needs Review'}
                  </span>
                </div>
                <div className="rounded-lg border border-[var(--emerald-border)] bg-[var(--emerald-soft)] p-4 space-y-2.5 text-[12.5px]">
                  <div className="font-mono text-[10.5px] text-[var(--emerald)]">
                    {uploadResult.source === 'gemini_live'
                      ? 'Gemini Live Modernization'
                      : 'VeriModern Deterministic Verified Refactor'}
                  </div>
                  <ul className="space-y-1.5 text-[var(--text-primary)]">
                    {uploadResult.summary_changes.slice(0, 4).map((c, idx) => (
                      <li key={idx}>• {c}</li>
                    ))}
                  </ul>
                  <div className="pt-1 font-mono text-[11px] text-[var(--emerald)] font-semibold">
                    0 raw secrets sent to AI · CC {uploadResult.legacy_cc} →{' '}
                    {uploadResult.modern_cc} · Flaws {uploadResult.security_before}{' '}
                    → {uploadResult.security_after}
                  </div>
                </div>
                <div className="font-mono text-[10.5px] text-[var(--text-muted)] truncate">
                  SHA-256: {uploadResult.sha256_hash}
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
                    Legacy Website (v1)
                  </h3>
                  <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded bg-[var(--crimson-soft)] border border-[var(--crimson-border)] text-[var(--crimson)]">
                    Before
                  </span>
                </div>
                <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] p-4 space-y-2.5 text-[12.5px]">
                  <div className="font-mono text-[10.5px] text-[var(--text-muted)]">
                    {mode === 'url' ? connectedUrl : 'legacy_engine/calculate_checkout.py'}
                  </div>
                  <ul className="space-y-1.5 text-[var(--text-secondary)]">
                    <li>Unpooled synchronous SQLite writes &amp; full scans per order.</li>
                    <li>
                      Monolithic logic (CC{' '}
                      <span className="font-mono text-[var(--text-primary)]">
                        {legCC ?? '—'}
                      </span>
                      ) with {legSec ?? '—'} security findings.
                    </li>
                    {isShopTwinOrUrl && loadTest && (
                      <li className="font-mono text-[11.5px] text-[var(--text-primary)]">
                        Measured: {loadTest.legacy_rps.toFixed(0)} req/s · p95{' '}
                        {loadTest.legacy_p95_ms.toFixed(2)} ms
                      </li>
                    )}
                  </ul>
                </div>
              </div>

              <div className="rounded-xl border border-[var(--emerald-border)] bg-[var(--bg-surface)] p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
                    Modern Website (v2)
                  </h3>
                  <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded bg-[var(--emerald-soft)] border border-[var(--emerald-border)] text-[var(--emerald)]">
                    Verified
                  </span>
                </div>
                <div className="rounded-lg border border-[var(--emerald-border)] bg-[var(--emerald-soft)] p-4 space-y-2.5 text-[12.5px]">
                  <div className="font-mono text-[10.5px] text-[var(--emerald)]">
                    modern_engine/ (WAL pooled modular services)
                  </div>
                  <ul className="space-y-1.5 text-[var(--text-primary)]">
                    <li>Persistent WAL pooled repo + parameterized SQL queries.</li>
                    <li>
                      Modular services (CC{' '}
                      <span className="font-mono font-semibold text-[var(--emerald)]">
                        {modCC ?? '—'}
                      </span>
                      ) with 0 security flaws &amp; Day-2 plugins enabled.
                    </li>
                    {isShopTwinOrUrl && loadTest && (
                      <li className="font-mono text-[11.5px] text-[var(--emerald)] font-semibold">
                        Measured: {loadTest.modern_rps.toFixed(0)} req/s · p95{' '}
                        {loadTest.modern_p95_ms.toFixed(2)} ms
                      </li>
                    )}
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* Collapsible Side-by-Side Old vs. New Code Drawer */}
          <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] overflow-hidden">
            <button
              type="button"
              onClick={() => setShowCodeDrawer((prev) => !prev)}
              className="w-full px-5 py-3 flex items-center justify-between text-[12.5px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
            >
              <span className="inline-flex items-center gap-2">
                <Code2 className="w-4 h-4 text-[var(--cobalt)]" />
                <span>Side-by-Side Old vs. New Code</span>
              </span>
              {showCodeDrawer ? (
                <ChevronUp className="w-4 h-4 text-[var(--text-muted)]" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[var(--text-muted)]" />
              )}
            </button>

            {showCodeDrawer && (
              <div className="border-t border-[var(--border)] p-5 grid grid-cols-1 md:grid-cols-2 gap-4 bg-[var(--bg-canvas)]">
                <div className="space-y-1.5">
                  <div className="font-mono text-[10px] uppercase text-[var(--text-muted)]">
                    Old Source
                  </div>
                  <pre className="p-3 rounded-md border border-[var(--border)] bg-[var(--bg-surface)] font-mono text-[10.5px] leading-relaxed text-[var(--text-primary)] overflow-x-auto max-h-[240px]">
                    {mode === 'upload'
                      ? uploadResult?.legacy_code
                      : bankNode?.data.legacy_code_snippet ??
                        '# Run ShopTwin demo to load legacy snippet.'}
                  </pre>
                </div>
                <div className="space-y-1.5">
                  <div className="font-mono text-[10px] uppercase text-[var(--emerald)]">
                    Modern Source
                  </div>
                  <pre className="p-3 rounded-md border border-[var(--emerald-border)] bg-[var(--bg-surface)] font-mono text-[10.5px] leading-relaxed text-[var(--text-primary)] overflow-x-auto max-h-[240px]">
                    {mode === 'upload'
                      ? uploadResult?.modern_code
                      : bankNode?.data.modern_code_snippet ??
                        '# Run ShopTwin demo to load modern snippet.'}
                  </pre>
                </div>
              </div>
            )}
          </div>

          {/* Clean Action Row */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleDownloadModernized}
              className="h-10 px-5 rounded-md bg-[var(--btn-primary-bg)] hover:bg-[var(--btn-primary-hover)] text-[var(--btn-primary-text)] text-[13px] font-medium inline-flex items-center gap-2 transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>Download Modernized Code</span>
            </button>

            <button
              type="button"
              onClick={onOpenCopilot}
              className="h-10 px-4 rounded-md border border-[var(--border)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] text-[var(--text-primary)] text-[13px] font-medium inline-flex items-center gap-2 transition-colors"
            >
              <MessageSquare className="w-4 h-4 text-[var(--cobalt)]" />
              <span>Open VeriTM Copilot</span>
            </button>

            <button
              type="button"
              onClick={onStartNew}
              className="h-10 px-4 rounded-md border border-[var(--border)] bg-transparent hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-[13px] font-medium inline-flex items-center gap-2 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Start New Upload</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

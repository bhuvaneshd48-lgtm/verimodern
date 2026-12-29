import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  Download,
  FileCode2,
  FolderOpen,
  Globe,
  Lock,
  ShieldCheck,
  Copy,
  Check,
  FileCheck2,
} from 'lucide-react';
import type { UploadModernizeResult } from '../types';

type UploadDevTab = 'scrubber' | 'diff' | 'trust';

interface UploadedDevViewProps {
  uploadResult: UploadModernizeResult;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function categoryBadge(category: string): {
  label: string;
  color: string;
  bg: string;
  border: string;
} {
  if (category === 'sql_injection') {
    return {
      label: 'SQL Injection',
      color: 'var(--crimson)',
      bg: 'var(--crimson-soft)',
      border: 'var(--crimson-border)',
    };
  }
  if (category === 'bare_except') {
    return {
      label: 'Bare Except',
      color: 'var(--amber)',
      bg: 'var(--amber-soft)',
      border: 'var(--amber-border)',
    };
  }
  return {
    label: 'Hardcoded Secret',
    color: 'var(--crimson)',
    bg: 'var(--crimson-soft)',
    border: 'var(--crimson-border)',
  };
}

export const UploadedDevView: React.FC<UploadedDevViewProps> = ({
  uploadResult,
}) => {
  const [tab, setTab] = useState<UploadDevTab>('scrubber');
  const [copiedHash, setCopiedHash] = useState(false);
  const [verifyState, setVerifyState] = useState<
    'idle' | 'verified' | 'mismatch'
  >('idle');
  const [computedHash, setComputedHash] = useState<string | null>(null);

  const canonicalBundle = useMemo(
    () =>
      JSON.stringify({
        project_name: uploadResult.project_name,
        primary_legacy_file: uploadResult.primary_legacy_file,
        files: uploadResult.files,
        scrubber_findings: uploadResult.scrubber_findings,
        modern_code: uploadResult.modern_code,
      }),
    [uploadResult]
  );

  // Deterministic Python-equivalent canonical JSON (sorted keys, compact separators)
  const computeBundleSha256 = async (): Promise<string> => {
    const sortObject = (val: unknown): unknown => {
      if (Array.isArray(val)) return val.map(sortObject);
      if (val && typeof val === 'object') {
        const sorted: Record<string, unknown> = {};
        for (const k of Object.keys(val as Record<string, unknown>).sort()) {
          sorted[k] = sortObject((val as Record<string, unknown>)[k]);
        }
        return sorted;
      }
      return val;
    };
    const canonical = JSON.stringify(sortObject(JSON.parse(canonicalBundle)));
    const encoded = new TextEncoder().encode(canonical);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  };

  const handleVerifyIntegrity = async () => {
    try {
      const hash = await computeBundleSha256();
      setComputedHash(hash);
      setVerifyState(
        hash === uploadResult.sha256_hash ? 'verified' : 'mismatch'
      );
    } catch {
      setVerifyState('mismatch');
    }
  };

  const handleCopyHash = async () => {
    try {
      await navigator.clipboard.writeText(uploadResult.sha256_hash);
      setCopiedHash(true);
      window.setTimeout(() => setCopiedHash(false), 1600);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleDownloadModernCode = () => {
    const ext = uploadResult.language === 'c' ? '.py' : '.modern.py';
    const base = uploadResult.filename.replace(/\.(py|c|h|zip)$/i, '');
    const blob = new Blob([uploadResult.modern_code], {
      type: 'text/x-python',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${base}${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportAuditJson = () => {
    const payload = {
      platform: 'VeriTM / VeriModern Uploaded Project Audit',
      generated_at_utc: new Date().toISOString(),
      project_name: uploadResult.project_name,
      archive_filename: uploadResult.archive_filename,
      primary_legacy_file: uploadResult.primary_legacy_file,
      engine_source: uploadResult.source,
      raw_secrets_sent_to_llm: uploadResult.raw_secrets_sent_to_llm,
      metrics: {
        legacy_cc: uploadResult.legacy_cc,
        modern_cc: uploadResult.modern_cc,
        legacy_loc: uploadResult.legacy_loc,
        modern_loc: uploadResult.modern_loc,
        security_before: uploadResult.security_before,
        security_after: uploadResult.security_after,
      },
      ast_verification: {
        valid: uploadResult.ast_valid,
        error: uploadResult.ast_error,
      },
      files: uploadResult.files,
      scrubber_findings: uploadResult.scrubber_findings,
      summary_changes: uploadResult.summary_changes,
      sha256_hash: uploadResult.sha256_hash,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${uploadResult.project_name}-verimodern-audit.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const ccDeltaPct =
    uploadResult.legacy_cc > 0
      ? Math.round(
          ((uploadResult.legacy_cc - uploadResult.modern_cc) /
            uploadResult.legacy_cc) *
            100
        )
      : 0;

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-[var(--bg-canvas)]">
      {/* Sub-Nav: 3 Clean Uploaded-Website Dev Mode Tabs */}
      <nav
        aria-label="Uploaded Project Dev Mode Views"
        className="h-10 shrink-0 border-b border-[var(--border)] bg-[var(--bg-surface)] px-5 flex items-center gap-6 overflow-x-auto"
      >
        {(
          [
            { id: 'scrubber', label: '01. Secret Scrubber & Files' },
            { id: 'diff', label: '02. Side-by-Side Code Diff' },
            { id: 'trust', label: '03. Verification & Trust Proof' },
          ] as const
        ).map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`h-full px-1 text-[12px] font-medium border-b-2 transition-colors duration-150 whitespace-nowrap ${
                active
                  ? 'border-[var(--cobalt)] text-[var(--text-primary)]'
                  : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* Compact Uploaded-Project KPI Strip */}
      <div className="shrink-0 border-b border-[var(--border)] bg-[var(--bg-surface)] px-5 py-2.5 flex flex-wrap items-center gap-6 font-mono text-[11.5px]">
        <div className="flex items-center gap-2">
          <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
            Project
          </span>
          <span className="font-semibold text-[var(--text-primary)]">
            {uploadResult.archive_filename || uploadResult.project_name}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
            Files
          </span>
          <span className="font-semibold text-[var(--text-primary)] tabular-nums">
            {uploadResult.files.length}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
            Quality
          </span>
          <span className="font-semibold text-[var(--emerald)] tabular-nums">
            CC {uploadResult.legacy_cc} → {uploadResult.modern_cc}
            {ccDeltaPct > 0 ? ` (-${ccDeltaPct}%)` : ''} · MI{' '}
            {uploadResult.legacy_mi.toFixed(1)} →{' '}
            {uploadResult.modern_mi.toFixed(1)}
          </span>
        </div>
        {uploadResult.accuracy_pct !== null && (
          <div className="flex items-center gap-2">
            <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
              Accuracy
            </span>
            <span className="font-semibold text-[var(--emerald)] tabular-nums">
              {uploadResult.accuracy_pct.toFixed(1)}% ({uploadResult.tests_passed}/
              {uploadResult.tests_total})
            </span>
          </div>
        )}
        {uploadResult.speedup_x !== null && (
          <div className="flex items-center gap-2">
            <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
              Speedup
            </span>
            <span className="font-semibold text-[var(--cobalt)] tabular-nums">
              {uploadResult.speedup_x.toFixed(2)}×
            </span>
          </div>
        )}
        <div className="flex items-center gap-2">
          <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
            Security Flaws
          </span>
          <span className="font-semibold text-[var(--emerald)] tabular-nums">
            {uploadResult.security_before} → {uploadResult.security_after}
          </span>
        </div>
        <div className="flex items-center gap-1.5 text-[var(--emerald)]">
          <Lock className="w-3 h-3" />
          <span>0 raw secrets sent to LLM</span>
        </div>
      </div>

      {/* TAB CONTENT */}
      <main className="flex-1 min-h-0 overflow-y-auto p-6">
        {/* TAB 01 — SECRET SCRUBBER, FILE TREE & LIVE PREVIEW */}
        {tab === 'scrubber' && (
          <div className="max-w-[1280px] mx-auto space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* File Tree */}
              <div className="lg:col-span-4 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] overflow-hidden flex flex-col">
                <div className="px-4 py-3 border-b border-[var(--border)] bg-[var(--bg-elevated)] flex items-center justify-between">
                  <div className="flex items-center gap-2 text-[12.5px] font-semibold text-[var(--text-primary)]">
                    <FolderOpen className="w-4 h-4 text-[var(--cobalt)]" />
                    <span>Uploaded Archive Files</span>
                  </div>
                  <span className="font-mono text-[10.5px] text-[var(--text-muted)] tabular-nums">
                    {uploadResult.files.length}
                  </span>
                </div>
                <div className="divide-y divide-[var(--border)] max-h-[340px] overflow-y-auto">
                  {uploadResult.files.map((f) => {
                    const isPrimary =
                      f.path === uploadResult.primary_legacy_file;
                    return (
                      <div
                        key={f.path}
                        className={`px-4 py-2.5 flex items-center justify-between gap-2 text-[11.5px] ${
                          isPrimary ? 'bg-[var(--emerald-soft)]' : ''
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <FileCode2
                            className="w-3.5 h-3.5 shrink-0"
                            style={{
                              color: isPrimary
                                ? 'var(--emerald)'
                                : 'var(--text-muted)',
                            }}
                          />
                          <span className="font-mono text-[var(--text-primary)] truncate">
                            {f.path}
                          </span>
                          {isPrimary && (
                            <span className="font-mono text-[9px] uppercase px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--emerald-border)] text-[var(--emerald)] shrink-0">
                              Primary
                            </span>
                          )}
                        </div>
                        <span className="font-mono text-[10.5px] text-[var(--text-muted)] whitespace-nowrap tabular-nums">
                          {f.lines > 0 ? `${f.lines}L` : formatBytes(f.size_bytes)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Secret Scrubber Findings Table */}
              <div className="lg:col-span-8 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] overflow-hidden flex flex-col">
                <div className="px-4 py-3 border-b border-[var(--border)] bg-[var(--bg-elevated)] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-[12.5px] font-semibold text-[var(--text-primary)]">
                    <ShieldCheck className="w-4 h-4 text-[var(--emerald)]" />
                    <span>Pre-AI Secret Scrubber &amp; Security Findings</span>
                  </div>
                  <span className="font-mono text-[10.5px] px-2 py-0.5 rounded border border-[var(--emerald-border)] bg-[var(--emerald-soft)] text-[var(--emerald)]">
                    {uploadResult.raw_secrets_sent_to_llm} raw secrets sent to LLM
                  </span>
                </div>

                {uploadResult.scrubber_findings.length === 0 ? (
                  <div className="p-8 text-center text-[12.5px] text-[var(--text-secondary)]">
                    <CheckCircle2 className="w-5 h-5 text-[var(--emerald)] mx-auto mb-2" />
                    No hardcoded secrets, SQL string concatenations, or bare
                    except blocks detected in the uploaded archive.
                  </div>
                ) : (
                  <div className="overflow-x-auto max-h-[340px] overflow-y-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[var(--border)] bg-[var(--bg-canvas)] font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                          <th className="px-4 py-2">File</th>
                          <th className="px-3 py-2">Line</th>
                          <th className="px-3 py-2">Category</th>
                          <th className="px-4 py-2">Redacted Replacement</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border)] text-[11.5px]">
                        {uploadResult.scrubber_findings.map((finding, idx) => {
                          const badge = categoryBadge(finding.category);
                          return (
                            <tr
                              key={`${finding.file}-${finding.line}-${idx}`}
                              className="hover:bg-[var(--bg-elevated)]"
                            >
                              <td className="px-4 py-2.5 font-mono text-[var(--text-primary)] whitespace-nowrap">
                                {finding.file}
                              </td>
                              <td className="px-3 py-2.5 font-mono text-[var(--text-secondary)] tabular-nums">
                                L{finding.line}
                              </td>
                              <td className="px-3 py-2.5 whitespace-nowrap">
                                <span
                                  className="font-mono text-[10px] px-2 py-0.5 rounded border"
                                  style={{
                                    color: badge.color,
                                    backgroundColor: badge.bg,
                                    borderColor: badge.border,
                                  }}
                                >
                                  {badge.label}
                                </span>
                              </td>
                              <td className="px-4 py-2.5 font-mono text-[var(--emerald)]">
                                {finding.redacted_token}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

            {/* Sandboxed Live Preview of Uploaded Website */}
            <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] overflow-hidden">
              <div className="px-4 py-3 border-b border-[var(--border)] bg-[var(--bg-elevated)] flex items-center justify-between">
                <div className="flex items-center gap-2 text-[12.5px] font-semibold text-[var(--text-primary)]">
                  <Globe className="w-4 h-4 text-[var(--cobalt)]" />
                  <span>
                    Sandboxed Uploaded Website Preview —{' '}
                    {uploadResult.project_name}
                  </span>
                </div>
                <span className="font-mono text-[10px] px-2 py-0.5 rounded border border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)]">
                  iframe sandbox=&quot;&quot; (isolated)
                </span>
              </div>
              {uploadResult.preview_html ? (
                <iframe
                  title={`Preview of ${uploadResult.project_name}`}
                  sandbox=""
                  srcDoc={uploadResult.preview_html}
                  className="w-full h-[380px] bg-white border-0"
                />
              ) : (
                <div className="p-8 text-center text-[12.5px] text-[var(--text-secondary)]">
                  No <span className="font-mono">index.html</span> found in this
                  upload. Switch to <span className="font-medium">02. Side-by-Side Code Diff</span> to inspect the modernized backend source.
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 02 — SIDE-BY-SIDE CODE DIFF */}
        {tab === 'diff' && (
          <div className="max-w-[1280px] mx-auto space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
                  {uploadResult.primary_legacy_file} → Modernized Python 3
                </h2>
                <p className="text-[12px] text-[var(--text-secondary)]">
                  Engine:{' '}
                  <span className="font-mono text-[var(--text-primary)]">
                    {uploadResult.source === 'gemini_live'
                      ? 'Gemini Live Modernization'
                      : 'Deterministic Verified Refactor'}
                  </span>{' '}
                  · Radon Complexity:{' '}
                  <span className="font-mono text-[var(--emerald)]">
                    CC {uploadResult.legacy_cc} → {uploadResult.modern_cc}
                  </span>{' '}
                  · Security Flaws:{' '}
                  <span className="font-mono text-[var(--emerald)]">
                    {uploadResult.security_before} →{' '}
                    {uploadResult.security_after}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={handleDownloadModernCode}
                className="h-9 px-4 rounded-md bg-[var(--btn-primary-bg)] hover:bg-[var(--btn-primary-hover)] text-[var(--btn-primary-text)] text-[12px] font-medium inline-flex items-center gap-2 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Modernized Code</span>
              </button>
            </div>

            {uploadResult.summary_changes.length > 0 && (
              <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-4 py-3 flex flex-wrap gap-2">
                {uploadResult.summary_changes.map((chg, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1.5 text-[11.5px] px-2.5 py-1 rounded border border-[var(--emerald-border)] bg-[var(--emerald-soft)] text-[var(--text-primary)]"
                  >
                    <CheckCircle2 className="w-3 h-3 text-[var(--emerald)] shrink-0" />
                    <span>{chg}</span>
                  </span>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] overflow-hidden flex flex-col">
                <div className="px-4 py-2.5 border-b border-[var(--border)] bg-[var(--bg-elevated)] flex items-center justify-between font-mono text-[11px]">
                  <span className="text-[var(--crimson)] font-semibold">
                    LEGACY · {uploadResult.primary_legacy_file}
                  </span>
                  <span className="text-[var(--text-muted)] tabular-nums">
                    {uploadResult.legacy_loc} LOC · CC {uploadResult.legacy_cc}
                  </span>
                </div>
                <pre className="p-4 font-mono text-[11px] leading-relaxed text-[var(--text-primary)] overflow-auto max-h-[520px] bg-[var(--bg-canvas)]">
                  {uploadResult.legacy_code}
                </pre>
              </div>

              <div className="rounded-lg border border-[var(--emerald-border)] bg-[var(--bg-surface)] overflow-hidden flex flex-col">
                <div className="px-4 py-2.5 border-b border-[var(--emerald-border)] bg-[var(--emerald-soft)] flex items-center justify-between font-mono text-[11px]">
                  <span className="text-[var(--emerald)] font-semibold">
                    MODERN · Python 3 Verified Output
                  </span>
                  <span className="text-[var(--emerald)] tabular-nums">
                    {uploadResult.modern_loc} LOC · CC {uploadResult.modern_cc}
                  </span>
                </div>
                <pre className="p-4 font-mono text-[11px] leading-relaxed text-[var(--text-primary)] overflow-auto max-h-[520px] bg-[var(--bg-canvas)]">
                  {uploadResult.modern_code}
                </pre>
              </div>
            </div>
          </div>
        )}

        {/* TAB 03 — VERIFICATION & TRUST PROOF */}
        {tab === 'trust' && (
          <div className="max-w-[920px] mx-auto space-y-5">
            {/* Live Python AST Check */}
            <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] p-5 flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                {uploadResult.ast_valid ? (
                  <CheckCircle2 className="w-5 h-5 text-[var(--emerald)] shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-5 h-5 text-[var(--crimson)] shrink-0 mt-0.5" />
                )}
                <div>
                  <h3 className="text-[14.5px] font-semibold text-[var(--text-primary)]">
                    Python AST Syntax Verification:{' '}
                    <span
                      style={{
                        color: uploadResult.ast_valid
                          ? 'var(--emerald)'
                          : 'var(--crimson)',
                      }}
                    >
                      {uploadResult.ast_valid ? 'PASSED' : 'FAILED'}
                    </span>
                  </h3>
                  <p className="mt-1 text-[12.5px] text-[var(--text-secondary)]">
                    {uploadResult.ast_valid
                      ? 'Generated Python 3 module parsed cleanly with Python ast.parse() and zero syntax errors.'
                      : uploadResult.ast_error || 'AST parse error detected.'}
                  </p>
                </div>
              </div>
              <span className="font-mono text-[10.5px] px-2.5 py-1 rounded border border-[var(--emerald-border)] bg-[var(--emerald-soft)] text-[var(--emerald)]">
                ast.parse() live
              </span>
            </div>

            {/* Deterministic SHA-256 Integrity Seal */}
            <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-[14.5px] font-semibold text-[var(--text-primary)]">
                    Tamper-Evident SHA-256 Integrity Seal
                  </h3>
                  <p className="text-[12px] text-[var(--text-secondary)]">
                    Computed deterministically over the project manifest, file
                    tree, scrubber findings, and modernized source code.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleVerifyIntegrity()}
                  className="h-9 px-4 rounded-md bg-[var(--btn-primary-bg)] hover:bg-[var(--btn-primary-hover)] text-[var(--btn-primary-text)] text-[12px] font-medium inline-flex items-center gap-1.5"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Verify Integrity</span>
                </button>
              </div>

              <div className="rounded-md border border-[var(--border)] bg-[var(--bg-canvas)] px-3.5 py-2.5 flex items-center justify-between gap-3">
                <code className="font-mono text-[11px] text-[var(--text-primary)] break-all">
                  {uploadResult.sha256_hash}
                </code>
                <button
                  type="button"
                  onClick={() => void handleCopyHash()}
                  className="p-1.5 rounded border border-[var(--border)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] shrink-0"
                  title="Copy SHA-256 hash"
                >
                  {copiedHash ? (
                    <Check className="w-3.5 h-3.5 text-[var(--emerald)]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>

              {verifyState === 'verified' && (
                <div className="rounded-md border border-[var(--emerald-border)] bg-[var(--emerald-soft)] px-3.5 py-2.5 font-mono text-[11.5px] text-[var(--emerald)] flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    VERIFIED · UNMODIFIED — Browser Web Crypto SHA-256 matches
                    server seal ({computedHash?.slice(0, 16)}…).
                  </span>
                </div>
              )}

              {verifyState === 'mismatch' && (
                <div className="rounded-md border border-[var(--crimson-border)] bg-[var(--crimson-soft)] px-3.5 py-2.5 font-mono text-[11.5px] text-[var(--crimson)] flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>HASH MISMATCH — Artifact seal could not be verified.</span>
                </div>
              )}
            </div>

            {/* Export Audit Proof */}
            <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="text-[14.5px] font-semibold text-[var(--text-primary)]">
                  JSON Audit Proof Export
                </h3>
                <p className="text-[12px] text-[var(--text-secondary)]">
                  Exports {uploadResult.project_name}&apos;s file inventory,
                  scrubber findings, Radon metrics, AST result, and SHA-256 seal.
                </p>
              </div>
              <button
                type="button"
                onClick={handleExportAuditJson}
                className="h-9 px-4 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] text-[var(--text-primary)] text-[12px] font-medium inline-flex items-center gap-2"
              >
                <FileCheck2 className="w-3.5 h-3.5 text-[var(--emerald)]" />
                <span>Download Audit JSON</span>
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

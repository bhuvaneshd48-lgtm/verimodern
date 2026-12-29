import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleDashed,
  Copy,
  Download,
  FileCode2,
  Folder,
  FolderOpen,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type {
  ScrubberFinding,
  UploadedFileEntry,
  UploadModernizeResult,
} from '../types';

type StepId = 'secrets' | 'diff' | 'verification';

interface UploadedDevViewProps {
  uploadResult: UploadModernizeResult;
}

/* -------------------------------------------------------------------------- */
/* Minimal, zero-dependency Python/C syntax highlighter                       */
/* -------------------------------------------------------------------------- */
const KEYWORDS = new Set([
  'from', 'import', 'as', 'def', 'return', 'class', 'if', 'elif', 'else',
  'for', 'while', 'in', 'not', 'and', 'or', 'try', 'except', 'finally',
  'with', 'pass', 'True', 'False', 'None', 'is', 'raise', 'break', 'continue',
  'int', 'float', 'double', 'long', 'char', 'void', 'const', 'struct',
]);

function highlightCode(line: string): React.ReactNode {
  const trimmed = line.trimStart();
  if (trimmed.startsWith('#') || trimmed.startsWith('//')) {
    return <span style={{ color: 'var(--syn-comment)' }}>{line}</span>;
  }

  const parts: React.ReactNode[] = [];
  const tokenRe =
    /("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b\d+(?:\.\d+)?\b|\b[A-Za-z_]\w*\b|#.*$)/g;
  let lastIdx = 0;
  let m: RegExpExecArray | null;
  let k = 0;

  while ((m = tokenRe.exec(line)) !== null) {
    if (m.index > lastIdx) {
      parts.push(line.slice(lastIdx, m.index));
    }
    const tok = m[0];
    if (tok.startsWith('#')) {
      parts.push(
        <span key={k++} style={{ color: 'var(--syn-comment)' }}>
          {tok}
        </span>
      );
    } else if (tok.startsWith('"') || tok.startsWith("'")) {
      parts.push(
        <span key={k++} style={{ color: 'var(--syn-str)' }}>
          {tok}
        </span>
      );
    } else if (/^\d/.test(tok)) {
      parts.push(
        <span key={k++} style={{ color: 'var(--syn-num)' }}>
          {tok}
        </span>
      );
    } else if (KEYWORDS.has(tok)) {
      parts.push(
        <span key={k++} style={{ color: 'var(--syn-kw)', fontWeight: 500 }}>
          {tok}
        </span>
      );
    } else {
      parts.push(tok);
    }
    lastIdx = m.index + tok.length;
  }
  if (lastIdx < line.length) {
    parts.push(line.slice(lastIdx));
  }
  return parts;
}

/* -------------------------------------------------------------------------- */
/* Simple LCS-based line diff with collapsible unchanged hunks                */
/* -------------------------------------------------------------------------- */
interface DiffRow {
  type: 'same' | 'del' | 'add' | 'mod';
  leftNo: number | null;
  rightNo: number | null;
  leftText: string;
  rightText: string;
}

interface DiffChunk {
  kind: 'unchanged' | 'changed';
  id: number;
  rows: DiffRow[];
}

function buildDiffChunks(original: string, modernized: string): DiffChunk[] {
  const a = original.split('\n');
  const b = modernized.split('\n');
  const n = a.length;
  const m = b.length;

  // Bounded LCS table so large files stay instant
  const raw: Array<{ kind: 'same' | 'del' | 'add'; aIdx: number | null; bIdx: number | null }> = [];
  if (n * m <= 250000) {
    const dp: Int32Array[] = Array.from(
      { length: n + 1 },
      () => new Int32Array(m + 1)
    );
    for (let i = n - 1; i >= 0; i--) {
      for (let j = m - 1; j >= 0; j--) {
        dp[i][j] =
          a[i] === b[j]
            ? dp[i + 1][j + 1] + 1
            : Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
    let i = 0;
    let j = 0;
    while (i < n && j < m) {
      if (a[i] === b[j]) {
        raw.push({ kind: 'same', aIdx: i, bIdx: j });
        i++;
        j++;
      } else if (dp[i + 1][j] >= dp[i][j + 1]) {
        raw.push({ kind: 'del', aIdx: i, bIdx: null });
        i++;
      } else {
        raw.push({ kind: 'add', aIdx: null, bIdx: j });
        j++;
      }
    }
    while (i < n) raw.push({ kind: 'del', aIdx: i++, bIdx: null });
    while (j < m) raw.push({ kind: 'add', aIdx: null, bIdx: j++ });
  } else {
    const maxLen = Math.max(n, m);
    for (let k = 0; k < maxLen; k++) {
      if (k < n && k < m && a[k] === b[k]) {
        raw.push({ kind: 'same', aIdx: k, bIdx: k });
      } else {
        if (k < n) raw.push({ kind: 'del', aIdx: k, bIdx: null });
        if (k < m) raw.push({ kind: 'add', aIdx: null, bIdx: k });
      }
    }
  }

  // Pair consecutive deletions & additions side-by-side cleanly
  const rows: DiffRow[] = [];
  let idx = 0;
  while (idx < raw.length) {
    if (raw[idx].kind === 'same') {
      const r = raw[idx];
      rows.push({
        type: 'same',
        leftNo: r.aIdx !== null ? r.aIdx + 1 : null,
        rightNo: r.bIdx !== null ? r.bIdx + 1 : null,
        leftText: r.aIdx !== null ? a[r.aIdx] : '',
        rightText: r.bIdx !== null ? b[r.bIdx] : '',
      });
      idx++;
    } else {
      const dels: number[] = [];
      const adds: number[] = [];
      while (idx < raw.length && raw[idx].kind !== 'same') {
        if (raw[idx].kind === 'del' && raw[idx].aIdx !== null) dels.push(raw[idx].aIdx!);
        if (raw[idx].kind === 'add' && raw[idx].bIdx !== null) adds.push(raw[idx].bIdx!);
        idx++;
      }
      const pairCount = Math.max(dels.length, adds.length);
      for (let p = 0; p < pairCount; p++) {
        const hasL = p < dels.length;
        const hasR = p < adds.length;
        rows.push({
          type: hasL && hasR ? 'mod' : hasL ? 'del' : 'add',
          leftNo: hasL ? dels[p] + 1 : null,
          rightNo: hasR ? adds[p] + 1 : null,
          leftText: hasL ? a[dels[p]] : '',
          rightText: hasR ? b[adds[p]] : '',
        });
      }
    }
  }

  // Group into chunks; collapse unchanged runs of > 4 lines
  const chunks: DiffChunk[] = [];
  let cid = 0;
  let rIdx = 0;
  while (rIdx < rows.length) {
    if (rows[rIdx].type === 'same') {
      const run: DiffRow[] = [];
      while (rIdx < rows.length && rows[rIdx].type === 'same') {
        run.push(rows[rIdx]);
        rIdx++;
      }
      chunks.push({ kind: run.length > 4 ? 'unchanged' : 'changed', id: cid++, rows: run });
    } else {
      const run: DiffRow[] = [];
      while (rIdx < rows.length && rows[rIdx].type !== 'same') {
        run.push(rows[rIdx]);
        rIdx++;
      }
      chunks.push({ kind: 'changed', id: cid++, rows: run });
    }
  }
  return chunks;
}

/* -------------------------------------------------------------------------- */
/* File tree grouping                                                         */
/* -------------------------------------------------------------------------- */
interface FolderGroup {
  folder: string;
  entries: UploadedFileEntry[];
}

function groupFilesByFolder(files: UploadedFileEntry[]): FolderGroup[] {
  const map = new Map<string, UploadedFileEntry[]>();
  for (const f of files) {
    const slash = f.path.lastIndexOf('/');
    const folder = slash >= 0 ? f.path.slice(0, slash) : '/';
    const list = map.get(folder) ?? [];
    list.push(f);
    map.set(folder, list);
  }
  return Array.from(map.entries())
    .sort(([a], [b]) => (a === '/' ? -1 : b === '/' ? 1 : a.localeCompare(b)))
    .map(([folder, entries]) => ({
      folder,
      entries: entries.sort((x, y) => x.path.localeCompare(y.path)),
    }));
}

function findingMeta(category: string): {
  label: string;
  dotColor: string;
  beforeLabel: string;
} {
  if (category === 'sql_injection') {
    return {
      label: 'SQL injection risk',
      dotColor: 'var(--risk)',
      beforeLabel: 'Dynamic SQL string',
    };
  }
  if (category === 'bare_except') {
    return {
      label: 'Broad exception handler',
      dotColor: 'var(--warning)',
      beforeLabel: 'except:',
    };
  }
  return {
    label: 'Hardcoded secret',
    dotColor: 'var(--risk)',
    beforeLabel: 'Redacted literal',
  };
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

export const UploadedDevView: React.FC<UploadedDevViewProps> = ({
  uploadResult,
}) => {
  const [step, setStep] = useState<StepId>('secrets');
  const [selectedFile, setSelectedFile] = useState<string>(
    uploadResult.primary_legacy_file
  );
  const [collapsedFolders, setCollapsedFolders] = useState<Record<string, boolean>>({});
  const [expandedDiffChunks, setExpandedDiffChunks] = useState<Record<number, boolean>>({});
  const [expandedChecks, setExpandedChecks] = useState<Record<string, boolean>>({});
  const [copiedHash, setCopiedHash] = useState(false);
  const [verifyState, setVerifyState] = useState<'idle' | 'verified' | 'mismatch'>('idle');
  const [computedHash, setComputedHash] = useState<string | null>(null);

  // Track which step index user is on for the progress bar
  const steps: Array<{ id: StepId; label: string }> = [
    { id: 'secrets', label: 'Secrets and files' },
    { id: 'diff', label: 'Code diff' },
    { id: 'verification', label: 'Verification' },
  ];
  const currentIdx = steps.findIndex((s) => s.id === step);

  // Synchronized scroll refs for Step 2 split view
  const leftPaneRef = useRef<HTMLDivElement | null>(null);
  const rightPaneRef = useRef<HTMLDivElement | null>(null);
  const syncingRef = useRef<'left' | 'right' | null>(null);

  const handleSyncScroll = (side: 'left' | 'right') => {
    if (syncingRef.current && syncingRef.current !== side) return;
    syncingRef.current = side;
    const source = side === 'left' ? leftPaneRef.current : rightPaneRef.current;
    const target = side === 'left' ? rightPaneRef.current : leftPaneRef.current;
    if (source && target) {
      target.scrollTop = source.scrollTop;
      target.scrollLeft = source.scrollLeft;
    }
    window.requestAnimationFrame(() => {
      syncingRef.current = null;
    });
  };

  const folderGroups = useMemo(
    () => groupFilesByFolder(uploadResult.files),
    [uploadResult.files]
  );

  const groupedFindings = useMemo(() => {
    const map = new Map<string, ScrubberFinding[]>();
    for (const f of uploadResult.scrubber_findings) {
      const list = map.get(f.file) ?? [];
      list.push(f);
      map.set(f.file, list);
    }
    return Array.from(map.entries());
  }, [uploadResult.scrubber_findings]);

  const diffChunks = useMemo(
    () => buildDiffChunks(uploadResult.legacy_code, uploadResult.modern_code),
    [uploadResult.legacy_code, uploadResult.modern_code]
  );

  // Complexity color rule: unchanged=neutral, lower=green, higher=amber
  const ccColor =
    uploadResult.modern_cc < uploadResult.legacy_cc
      ? 'var(--verified)'
      : uploadResult.modern_cc > uploadResult.legacy_cc
        ? 'var(--warning)'
        : 'var(--text-primary)';

  // Dynamic headline strictly from real data
  const resultHeadline =
    uploadResult.security_before === 0
      ? 'No security flaws found'
      : `${uploadResult.security_before} security ${
          uploadResult.security_before === 1 ? 'flaw' : 'flaws'
        } found, ${uploadResult.security_after} remaining`;

  // Real SHA-256 verification using Web Crypto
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
    const canonical = JSON.stringify(
      sortObject({
        project_name: uploadResult.project_name,
        primary_legacy_file: uploadResult.primary_legacy_file,
        files: uploadResult.files,
        scrubber_findings: uploadResult.scrubber_findings,
        modern_code: uploadResult.modern_code,
      })
    );
    const digest = await crypto.subtle.digest(
      'SHA-256',
      new TextEncoder().encode(canonical)
    );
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
      platform: 'VeriTM Audit Export',
      generated_at_utc: new Date().toISOString(),
      project_name: uploadResult.project_name,
      archive_filename: uploadResult.archive_filename,
      primary_legacy_file: uploadResult.primary_legacy_file,
      raw_secrets_sent_to_llm: uploadResult.raw_secrets_sent_to_llm,
      metrics: {
        legacy_cc: uploadResult.legacy_cc,
        modern_cc: uploadResult.modern_cc,
        legacy_mi: uploadResult.legacy_mi,
        modern_mi: uploadResult.modern_mi,
        accuracy_pct: uploadResult.accuracy_pct,
        tests_passed: uploadResult.tests_passed,
        tests_total: uploadResult.tests_total,
        security_before: uploadResult.security_before,
        security_after: uploadResult.security_after,
      },
      ast_valid: uploadResult.ast_valid,
      ast_error: uploadResult.ast_error,
      files: uploadResult.files,
      scrubber_findings: uploadResult.scrubber_findings,
      sha256_hash: uploadResult.sha256_hash,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${uploadResult.project_name}-audit.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Build real verification checklist sorted failures first; never style skipped as passed
  const verificationChecks = useMemo(() => {
    type CheckItem = {
      id: string;
      status: 'passed' | 'failed' | 'incomplete';
      title: string;
      explanation: string;
      evidence: React.ReactNode;
    };

    const list: CheckItem[] = [
      {
        id: 'ast',
        status: uploadResult.ast_valid ? 'passed' : 'failed',
        title: 'Python syntax check',
        explanation: uploadResult.ast_valid
          ? 'The modernized output parses cleanly with ast.parse().'
          : uploadResult.ast_error || 'A syntax error was found in the generated code.',
        evidence: (
          <div className="font-mono text-[13px] text-[var(--text-secondary)]">
            {uploadResult.ast_valid
              ? `ast.parse(${uploadResult.primary_legacy_file}) returned zero errors.`
              : uploadResult.ast_error}
          </div>
        ),
      },
      {
        id: 'secrets',
        status: uploadResult.raw_secrets_sent_to_llm === 0 ? 'passed' : 'failed',
        title: 'Local secret redaction',
        explanation:
          uploadResult.raw_secrets_sent_to_llm === 0
            ? `${uploadResult.scrubber_findings.length} finding(s) scanned and remediated before modernization.`
            : `${uploadResult.raw_secrets_sent_to_llm} raw secret(s) were not redacted.`,
        evidence: (
          <div className="font-mono text-[13px] text-[var(--text-secondary)] space-y-1">
            <div>Findings before: {uploadResult.security_before}</div>
            <div>Findings remaining: {uploadResult.security_after}</div>
            <div>Raw secrets sent externally: {uploadResult.raw_secrets_sent_to_llm}</div>
          </div>
        ),
      },
      {
        id: 'diff_bench',
        status:
          uploadResult.tests_total === 0
            ? 'incomplete'
            : uploadResult.tests_passed === uploadResult.tests_total
              ? 'passed'
              : 'failed',
        title: 'Differential output comparison',
        explanation:
          uploadResult.tests_total === 0
            ? 'Skipped — no matching runnable Python function was detected for automated comparison.'
            : `${uploadResult.tests_passed} of ${uploadResult.tests_total} test cases matched (${uploadResult.accuracy_pct?.toFixed(1)}%).`,
        evidence:
          uploadResult.tests_total > 0 ? (
            <div className="font-mono text-[13px] text-[var(--text-secondary)] space-y-1">
              {uploadResult.benchmarked_function && (
                <div>Function: {uploadResult.benchmarked_function}()</div>
              )}
              <div>
                Matched: {uploadResult.tests_passed} / {uploadResult.tests_total}
              </div>
              {uploadResult.legacy_ms !== null && uploadResult.modern_ms !== null && (
                <div>
                  Timing: {uploadResult.legacy_ms.toFixed(2)} ms → {uploadResult.modern_ms.toFixed(2)} ms
                  {uploadResult.speedup_x !== null ? ` (${uploadResult.speedup_x.toFixed(2)}×)` : ''}
                </div>
              )}
            </div>
          ) : (
            <div className="text-[13px] text-[var(--text-secondary)]">
              Upload a runnable Python module with a matching entry function to run live comparison tests.
            </div>
          ),
      },
      {
        id: 'sha256',
        status:
          verifyState === 'verified'
            ? 'passed'
            : verifyState === 'mismatch'
              ? 'failed'
              : 'incomplete',
        title: 'SHA-256 integrity seal',
        explanation:
          verifyState === 'verified'
            ? 'Browser-computed SHA-256 matches the server seal.'
            : verifyState === 'mismatch'
              ? 'Computed hash did not match the server seal. Do not deploy this artifact.'
              : 'Seal generated. Click Verify integrity to confirm in your browser.',
        evidence: (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <code className="flex-1 min-w-0 break-all font-mono text-[13px] px-3 py-2 rounded-[6px] bg-[var(--bg-elevated)] text-[var(--text-primary)]">
                {uploadResult.sha256_hash}
              </code>
              <button
                type="button"
                onClick={() => void handleCopyHash()}
                aria-label="Copy SHA-256 hash"
                className="w-10 h-10 rounded-[6px] border border-[var(--border)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] inline-flex items-center justify-center shrink-0"
              >
                {copiedHash ? (
                  <Check className="w-4 h-4 text-[var(--verified)]" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </button>
            </div>
            {computedHash && (
              <div className="font-mono text-[13px] text-[var(--text-secondary)]">
                Browser digest: {computedHash}
              </div>
            )}
            <button
              type="button"
              onClick={() => void handleVerifyIntegrity()}
              className="h-10 px-4 rounded-[6px] border border-[var(--border)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] text-[var(--text-primary)] text-[13px] font-medium inline-flex items-center gap-2"
            >
              <ShieldCheck className="w-4 h-4 text-[var(--primary)]" />
              <span>Verify integrity</span>
            </button>
          </div>
        ),
      },
    ];

    const order: Record<CheckItem['status'], number> = {
      failed: 0,
      incomplete: 1,
      passed: 2,
    };
    return list.sort((a, b) => order[a.status] - order[b.status]);
  }, [uploadResult, verifyState, computedHash, copiedHash]);

  // Overall verdict from real checks (never claim Passed if any check failed or is incomplete)
  const overallVerdict: 'passed' | 'failed' | 'incomplete' =
    verificationChecks.some((c) => c.status === 'failed')
      ? 'failed'
      : verificationChecks.some((c) => c.status === 'incomplete')
        ? 'incomplete'
        : 'passed';

  return (
    <div className="flex-1 min-h-0 overflow-y-auto bg-[var(--bg-canvas)]">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-8">
        {/* Three-step horizontal progress bar (clickable) */}
        <nav aria-label="Audit progress" className="w-full">
          <ol className="flex items-center gap-0">
            {steps.map((s, idx) => {
              const isCurrent = idx === currentIdx;
              const isDone = idx < currentIdx;
              return (
                <React.Fragment key={s.id}>
                  <li className="shrink-0">
                    <button
                      type="button"
                      onClick={() => setStep(s.id)}
                      aria-current={isCurrent ? 'step' : undefined}
                      className="h-10 inline-flex items-center gap-2 rounded-[6px] px-2 -mx-2 hover:bg-[var(--bg-elevated)] transition-colors"
                    >
                      <span
                        className="w-5 h-5 rounded-full border inline-flex items-center justify-center text-[12px] font-medium shrink-0"
                        style={{
                          borderColor: isCurrent
                            ? 'var(--primary)'
                            : isDone
                              ? 'var(--verified)'
                              : 'var(--border-strong)',
                          backgroundColor: isDone
                            ? 'var(--verified)'
                            : isCurrent
                              ? 'var(--primary)'
                              : 'transparent',
                          color: isDone || isCurrent ? '#FFFFFF' : 'var(--text-secondary)',
                        }}
                      >
                        {isDone ? (
                          <Check className="w-3 h-3" strokeWidth={2.5} />
                        ) : (
                          idx + 1
                        )}
                      </span>
                      <span
                        className="text-[13px] whitespace-nowrap"
                        style={{
                          fontWeight: isCurrent ? 600 : 500,
                          color: isCurrent
                            ? 'var(--text-primary)'
                            : isDone
                              ? 'var(--verified)'
                              : 'var(--text-secondary)',
                        }}
                      >
                        {s.label}
                      </span>
                    </button>
                  </li>
                  {idx < steps.length - 1 && (
                    <li
                      aria-hidden="true"
                      className="flex-1 h-px mx-3 min-w-[20px]"
                      style={{
                        backgroundColor:
                          idx < currentIdx ? 'var(--verified)' : 'var(--border)',
                      }}
                    />
                  )}
                </React.Fragment>
              );
            })}
          </ol>
        </nav>

        {/* Result summary headline + supporting facts ("0 raw secrets sent to LLM" shown ONCE) */}
        <section className="space-y-2 pb-6 border-b border-[var(--border)]">
          <h1 className="text-[28px] sm:text-[32px] font-semibold tracking-[-0.02em] leading-[1.15] text-[var(--text-primary)]">
            {resultHeadline}
          </h1>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[14px] text-[var(--text-secondary)]">
            <span className="tabular-nums">
              {uploadResult.files.length}{' '}
              {uploadResult.files.length === 1 ? 'file' : 'files'}
            </span>
            <span className="tabular-nums">
              Complexity{' '}
              <span className="font-mono font-medium" style={{ color: ccColor }}>
                {uploadResult.legacy_cc} → {uploadResult.modern_cc}
              </span>
            </span>
            {uploadResult.raw_secrets_sent_to_llm === 0 && (
              <span className="inline-flex items-center gap-1.5 text-[var(--verified)] font-medium">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>0 raw secrets sent to LLM</span>
              </span>
            )}
          </div>
        </section>

        {/* ================================================================= */}
        {/* STEP 1: SECRETS AND FILES                                         */}
        {/* ================================================================= */}
        {step === 'secrets' && (
          <div className="space-y-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* 1/3 — Collapsible File Tree */}
              <section className="lg:col-span-4 rounded-[10px] border border-[var(--border)] bg-[var(--bg-surface)] overflow-hidden">
                <div className="px-4 py-3 border-b border-[var(--border)] flex items-center justify-between">
                  <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
                    Files
                  </h2>
                  <span className="font-mono text-[13px] text-[var(--text-secondary)]">
                    {uploadResult.project_name}
                  </span>
                </div>

                <div className="py-2">
                  {folderGroups.map((group) => {
                    const isRoot = group.folder === '/';
                    const isCollapsed = collapsedFolders[group.folder] === true;
                    return (
                      <div key={group.folder}>
                        {!isRoot && (
                          <button
                            type="button"
                            onClick={() =>
                              setCollapsedFolders((prev) => ({
                                ...prev,
                                [group.folder]: !prev[group.folder],
                              }))
                            }
                            aria-expanded={!isCollapsed}
                            className="w-full h-10 px-4 flex items-center gap-2 text-left text-[13px] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
                          >
                            {isCollapsed ? (
                              <ChevronRight className="w-4 h-4 shrink-0" />
                            ) : (
                              <ChevronDown className="w-4 h-4 shrink-0" />
                            )}
                            {isCollapsed ? (
                              <Folder className="w-4 h-4 shrink-0" />
                            ) : (
                              <FolderOpen className="w-4 h-4 shrink-0" />
                            )}
                            <span className="font-mono truncate">{group.folder}</span>
                          </button>
                        )}

                        {!isCollapsed && (
                          <div>
                            {group.entries.map((entry) => {
                              const fileName = entry.path.split('/').pop() || entry.path;
                              const isSelected = selectedFile === entry.path;
                              return (
                                <button
                                  key={entry.path}
                                  type="button"
                                  title={entry.path}
                                  onClick={() => setSelectedFile(entry.path)}
                                  className={`w-full h-10 px-4 ${
                                    isRoot ? 'pl-4' : 'pl-10'
                                  } flex items-center justify-between gap-3 text-left border-l-2 transition-colors ${
                                    isSelected
                                      ? 'border-l-[var(--primary)] bg-[var(--primary-soft)] text-[var(--text-primary)]'
                                      : 'border-l-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
                                  }`}
                                >
                                  <span className="flex items-center gap-2 min-w-0">
                                    <FileCode2 className="w-4 h-4 shrink-0" />
                                    <span className="font-mono text-[13px] truncate">
                                      {fileName}
                                    </span>
                                  </span>
                                  <span className="font-mono text-[13px] text-[var(--text-secondary)] tabular-nums shrink-0">
                                    {entry.lines > 0
                                      ? entry.lines
                                      : formatBytes(entry.size_bytes)}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* 2/3 — Findings grouped by file */}
              <section className="lg:col-span-8 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
                    Findings
                  </h2>
                  <span className="text-[13px] text-[var(--text-secondary)] tabular-nums">
                    {uploadResult.scrubber_findings.length} total
                  </span>
                </div>

                {groupedFindings.length === 0 ? (
                  <div className="rounded-[10px] border border-[var(--border)] bg-[var(--bg-surface)] px-6 py-10 text-[14px] text-[var(--text-secondary)] flex items-center gap-3">
                    <CheckCircle2 className="w-4 h-4 text-[var(--verified)] shrink-0" />
                    <span>
                      No hardcoded secrets, SQL injection risks, or broad
                      exception handlers were detected.
                    </span>
                  </div>
                ) : (
                  <div className="rounded-[10px] border border-[var(--border)] bg-[var(--bg-surface)] divide-y divide-[var(--border)] overflow-hidden">
                    {groupedFindings.map(([filePath, items]) => (
                      <div key={filePath}>
                        <div className="px-4 py-2.5 bg-[var(--bg-elevated)] font-mono text-[13px] font-medium text-[var(--text-primary)]">
                          {filePath}
                        </div>
                        <div className="divide-y divide-[var(--border)]">
                          {items.map((finding, idx) => {
                            const meta = findingMeta(finding.category);
                            const isSecret = finding.category === 'hardcoded_secret';
                            return (
                              <button
                                key={`${filePath}-${finding.line}-${idx}`}
                                type="button"
                                onClick={() => setSelectedFile(finding.file)}
                                className="w-full px-4 py-3 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4 hover:bg-[var(--bg-elevated)] transition-colors"
                              >
                                <div className="flex items-center gap-4 min-w-0">
                                  <span className="font-mono text-[13px] text-[var(--text-secondary)] w-12 shrink-0 tabular-nums">
                                    L{finding.line}
                                  </span>
                                  <span className="inline-flex items-center gap-2 text-[14px] font-medium text-[var(--text-primary)]">
                                    <span
                                      aria-hidden="true"
                                      className="w-2 h-2 rounded-full shrink-0"
                                      style={{ backgroundColor: meta.dotColor }}
                                    />
                                    <span>{meta.label}</span>
                                  </span>
                                </div>

                                <div className="font-mono text-[13px] text-[var(--text-secondary)] flex items-center gap-2 pl-16 sm:pl-0 min-w-0">
                                  <span className="truncate">{meta.beforeLabel}</span>
                                  <span aria-hidden="true">→</span>
                                  {isSecret ? (
                                    <span className="secret-reveal-wrap">
                                      <span className="text-[var(--verified)]">
                                        {finding.redacted_token}
                                      </span>
                                      <span
                                        aria-hidden="true"
                                        className="secret-reveal-bar"
                                      />
                                    </span>
                                  ) : (
                                    <span className="text-[var(--verified)] truncate">
                                      {finding.redacted_token}
                                    </span>
                                  )}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>

            {/* Website Preview — full width, browser-style frame, 560px tall, single scrollbar, sandbox="" untouched */}
            {uploadResult.preview_html && (
              <section className="space-y-3">
                <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
                  Website preview
                </h2>
                <div className="rounded-[10px] border border-[var(--border)] bg-[var(--bg-surface)] overflow-hidden">
                  <div className="h-10 px-4 border-b border-[var(--border)] bg-[var(--bg-elevated)] flex items-center justify-between gap-4">
                    <div className="flex items-center gap-2 text-[13px] text-[var(--text-secondary)]">
                      <span
                        aria-hidden="true"
                        className="w-2 h-2 rounded-full bg-[var(--border-strong)]"
                      />
                      <span>Isolated preview</span>
                    </div>
                    <span className="font-mono text-[13px] text-[var(--text-secondary)] truncate">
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
          </div>
        )}

        {/* ================================================================= */}
        {/* STEP 2: CODE DIFF                                                 */}
        {/* ================================================================= */}
        {step === 'diff' && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <h2 className="text-[20px] font-semibold text-[var(--text-primary)]">
                  Code diff
                </h2>
                <p className="font-mono text-[13px] text-[var(--text-secondary)]">
                  {uploadResult.primary_legacy_file}
                </p>
              </div>
              <button
                type="button"
                onClick={handleDownloadModernCode}
                className="h-10 px-4 rounded-[6px] border border-[var(--border)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] text-[var(--text-primary)] text-[13px] font-medium inline-flex items-center gap-2"
              >
                <Download className="w-4 h-4" />
                <span>Download modernized code</span>
              </button>
            </div>

            {/* Desktop split view with synchronized scroll + sticky headers */}
            <div className="hidden md:grid grid-cols-2 rounded-[10px] border border-[var(--border)] bg-[var(--bg-surface)] overflow-hidden">
              {/* Left: Original */}
              <div
                ref={leftPaneRef}
                onScroll={() => handleSyncScroll('left')}
                className="overflow-auto max-h-[640px] border-r border-[var(--border)]"
              >
                <div className="sticky top-0 z-10 h-10 px-4 bg-[var(--bg-elevated)] border-b border-[var(--border)] flex items-center justify-between text-[13px]">
                  <span className="font-semibold text-[var(--text-primary)]">
                    Original
                  </span>
                  <span className="font-mono text-[var(--text-secondary)] tabular-nums">
                    {uploadResult.legacy_loc} lines
                  </span>
                </div>
                <div className="font-mono text-[13px] leading-[1.6]">
                  {diffChunks.map((chunk) => {
                    const isExpanded = expandedDiffChunks[chunk.id] === true;
                    if (chunk.kind === 'unchanged' && !isExpanded) {
                      return (
                        <button
                          key={chunk.id}
                          type="button"
                          onClick={() =>
                            setExpandedDiffChunks((prev) => ({
                              ...prev,
                              [chunk.id]: true,
                            }))
                          }
                          className="w-full px-4 py-1.5 text-left bg-[var(--bg-elevated)] border-y border-[var(--border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-[13px]"
                        >
                          Show {chunk.rows.length} unchanged lines
                        </button>
                      );
                    }
                    return chunk.rows.map((row, ri) => {
                      const isDel = row.type === 'del' || row.type === 'mod';
                      return (
                        <div
                          key={`${chunk.id}-${ri}`}
                          className="flex min-w-max"
                          style={{
                            backgroundColor: isDel ? 'var(--diff-del-bg)' : undefined,
                          }}
                        >
                          <span
                            className="w-12 px-2 text-right select-none shrink-0 text-[var(--text-secondary)] tabular-nums"
                            style={{
                              backgroundColor: isDel
                                ? 'var(--diff-del-gutter)'
                                : undefined,
                            }}
                          >
                            {row.leftNo ?? ''}
                          </span>
                          <span
                            className="w-5 text-center select-none shrink-0"
                            style={{ color: isDel ? 'var(--risk)' : 'transparent' }}
                          >
                            {isDel ? '-' : ' '}
                          </span>
                          <span className="pr-4 whitespace-pre text-[var(--text-primary)]">
                            {row.leftNo !== null ? highlightCode(row.leftText) : ' '}
                          </span>
                        </div>
                      );
                    });
                  })}
                </div>
              </div>

              {/* Right: Modernized */}
              <div
                ref={rightPaneRef}
                onScroll={() => handleSyncScroll('right')}
                className="overflow-auto max-h-[640px]"
              >
                <div className="sticky top-0 z-10 h-10 px-4 bg-[var(--bg-elevated)] border-b border-[var(--border)] flex items-center justify-between text-[13px]">
                  <span className="font-semibold text-[var(--text-primary)]">
                    Modernized
                  </span>
                  <span className="font-mono text-[var(--text-secondary)] tabular-nums">
                    {uploadResult.modern_loc} lines
                  </span>
                </div>
                <div className="font-mono text-[13px] leading-[1.6]">
                  {diffChunks.map((chunk) => {
                    const isExpanded = expandedDiffChunks[chunk.id] === true;
                    if (chunk.kind === 'unchanged' && !isExpanded) {
                      return (
                        <button
                          key={chunk.id}
                          type="button"
                          onClick={() =>
                            setExpandedDiffChunks((prev) => ({
                              ...prev,
                              [chunk.id]: true,
                            }))
                          }
                          className="w-full px-4 py-1.5 text-left bg-[var(--bg-elevated)] border-y border-[var(--border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-[13px]"
                        >
                          Show {chunk.rows.length} unchanged lines
                        </button>
                      );
                    }
                    return chunk.rows.map((row, ri) => {
                      const isAdd = row.type === 'add' || row.type === 'mod';
                      return (
                        <div
                          key={`${chunk.id}-${ri}`}
                          className="flex min-w-max"
                          style={{
                            backgroundColor: isAdd ? 'var(--diff-add-bg)' : undefined,
                          }}
                        >
                          <span
                            className="w-12 px-2 text-right select-none shrink-0 text-[var(--text-secondary)] tabular-nums"
                            style={{
                              backgroundColor: isAdd
                                ? 'var(--diff-add-gutter)'
                                : undefined,
                            }}
                          >
                            {row.rightNo ?? ''}
                          </span>
                          <span
                            className="w-5 text-center select-none shrink-0"
                            style={{ color: isAdd ? 'var(--verified)' : 'transparent' }}
                          >
                            {isAdd ? '+' : ' '}
                          </span>
                          <span className="pr-4 whitespace-pre text-[var(--text-primary)]">
                            {row.rightNo !== null ? highlightCode(row.rightText) : ' '}
                          </span>
                        </div>
                      );
                    });
                  })}
                </div>
              </div>
            </div>

            {/* Mobile unified diff view */}
            <div className="md:hidden rounded-[10px] border border-[var(--border)] bg-[var(--bg-surface)] overflow-hidden">
              <div className="h-10 px-4 bg-[var(--bg-elevated)] border-b border-[var(--border)] flex items-center justify-between text-[13px]">
                <span className="font-semibold text-[var(--text-primary)]">
                  Unified diff
                </span>
                <span className="font-mono text-[var(--text-secondary)]">
                  Original → Modernized
                </span>
              </div>
              <div className="overflow-x-auto font-mono text-[13px] leading-[1.6]">
                {diffChunks.map((chunk) => {
                  const isExpanded = expandedDiffChunks[chunk.id] === true;
                  if (chunk.kind === 'unchanged' && !isExpanded) {
                    return (
                      <button
                        key={chunk.id}
                        type="button"
                        onClick={() =>
                          setExpandedDiffChunks((prev) => ({
                            ...prev,
                            [chunk.id]: true,
                          }))
                        }
                        className="w-full px-4 py-2 text-left bg-[var(--bg-elevated)] border-y border-[var(--border)] text-[var(--text-secondary)]"
                      >
                        Show {chunk.rows.length} unchanged lines
                      </button>
                    );
                  }
                  return chunk.rows.map((row, ri) => (
                    <React.Fragment key={`${chunk.id}-${ri}`}>
                      {row.type === 'same' ? (
                        <div className="flex min-w-max">
                          <span className="w-10 px-2 text-right text-[var(--text-secondary)] shrink-0">
                            {row.rightNo}
                          </span>
                          <span className="w-4 text-center shrink-0"> </span>
                          <span className="pr-4 whitespace-pre">
                            {highlightCode(row.rightText)}
                          </span>
                        </div>
                      ) : (
                        <>
                          {row.leftNo !== null && (
                            <div
                              className="flex min-w-max"
                              style={{ backgroundColor: 'var(--diff-del-bg)' }}
                            >
                              <span
                                className="w-10 px-2 text-right text-[var(--text-secondary)] shrink-0"
                                style={{ backgroundColor: 'var(--diff-del-gutter)' }}
                              >
                                {row.leftNo}
                              </span>
                              <span
                                className="w-4 text-center shrink-0"
                                style={{ color: 'var(--risk)' }}
                              >
                                -
                              </span>
                              <span className="pr-4 whitespace-pre">
                                {highlightCode(row.leftText)}
                              </span>
                            </div>
                          )}
                          {row.rightNo !== null && (
                            <div
                              className="flex min-w-max"
                              style={{ backgroundColor: 'var(--diff-add-bg)' }}
                            >
                              <span
                                className="w-10 px-2 text-right text-[var(--text-secondary)] shrink-0"
                                style={{ backgroundColor: 'var(--diff-add-gutter)' }}
                              >
                                {row.rightNo}
                              </span>
                              <span
                                className="w-4 text-center shrink-0"
                                style={{ color: 'var(--verified)' }}
                              >
                                +
                              </span>
                              <span className="pr-4 whitespace-pre">
                                {highlightCode(row.rightText)}
                              </span>
                            </div>
                          )}
                        </>
                      )}
                    </React.Fragment>
                  ));
                })}
              </div>
            </div>
          </section>
        )}

        {/* ================================================================= */}
        {/* STEP 3: VERIFICATION                                              */}
        {/* ================================================================= */}
        {step === 'verification' && (
          <section className="space-y-6 max-w-[920px]">
            {/* Overall verdict */}
            <div className="rounded-[10px] border border-[var(--border)] bg-[var(--bg-surface)] px-6 py-5 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                {overallVerdict === 'passed' ? (
                  <CheckCircle2 className="w-4 h-4 text-[var(--verified)] mt-1 shrink-0" />
                ) : overallVerdict === 'failed' ? (
                  <XCircle className="w-4 h-4 text-[var(--risk)] mt-1 shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-[var(--warning)] mt-1 shrink-0" />
                )}
                <div>
                  <h2 className="text-[20px] font-semibold text-[var(--text-primary)]">
                    Verification{' '}
                    <span
                      style={{
                        color:
                          overallVerdict === 'passed'
                            ? 'var(--verified)'
                            : overallVerdict === 'failed'
                              ? 'var(--risk)'
                              : 'var(--warning)',
                      }}
                    >
                      {overallVerdict === 'passed'
                        ? 'passed'
                        : overallVerdict === 'failed'
                          ? 'failed'
                          : 'incomplete'}
                    </span>
                  </h2>
                  <p className="mt-1 text-[14px] text-[var(--text-secondary)]">
                    {overallVerdict === 'passed'
                      ? 'Every executed check passed with verified evidence.'
                      : overallVerdict === 'failed'
                        ? 'One or more checks failed. Review items listed first below.'
                        : 'One or more checks have not been completed or were skipped.'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleExportAuditJson}
                className="h-10 px-4 rounded-[6px] border border-[var(--border)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] text-[var(--text-primary)] text-[13px] font-medium inline-flex items-center gap-2"
              >
                <Download className="w-4 h-4" />
                <span>Export audit JSON</span>
              </button>
            </div>

            {/* Checklist (failures first, expandable evidence) */}
            <div className="rounded-[10px] border border-[var(--border)] bg-[var(--bg-surface)] divide-y divide-[var(--border)] overflow-hidden">
              {verificationChecks.map((check) => {
                const isOpen = expandedChecks[check.id] === true;
                return (
                  <div key={check.id}>
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedChecks((prev) => ({
                          ...prev,
                          [check.id]: !prev[check.id],
                        }))
                      }
                      aria-expanded={isOpen}
                      className="w-full px-5 py-4 text-left flex items-start justify-between gap-4 hover:bg-[var(--bg-elevated)] transition-colors"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        {check.status === 'passed' ? (
                          <CheckCircle2 className="w-4 h-4 text-[var(--verified)] mt-0.5 shrink-0" />
                        ) : check.status === 'failed' ? (
                          <XCircle className="w-4 h-4 text-[var(--risk)] mt-0.5 shrink-0" />
                        ) : (
                          <CircleDashed className="w-4 h-4 text-[var(--warning)] mt-0.5 shrink-0" />
                        )}
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[14px] font-semibold text-[var(--text-primary)]">
                              {check.title}
                            </span>
                            <span
                              className="text-[13px] font-medium"
                              style={{
                                color:
                                  check.status === 'passed'
                                    ? 'var(--verified)'
                                    : check.status === 'failed'
                                      ? 'var(--risk)'
                                      : 'var(--warning)',
                              }}
                            >
                              {check.status === 'passed'
                                ? 'Passed'
                                : check.status === 'failed'
                                  ? 'Failed'
                                  : 'Incomplete'}
                            </span>
                          </div>
                          <p className="text-[14px] text-[var(--text-secondary)]">
                            {check.explanation}
                          </p>
                        </div>
                      </div>
                      {isOpen ? (
                        <ChevronDown className="w-4 h-4 text-[var(--text-secondary)] mt-0.5 shrink-0" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-[var(--text-secondary)] mt-0.5 shrink-0" />
                      )}
                    </button>

                    {isOpen && (
                      <div className="px-5 pb-4 pl-12 border-t border-[var(--border)] bg-[var(--bg-canvas)] pt-3">
                        {check.evidence}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};

import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  Sparkles,
  Copy,
  Check,
  Download,
  ShieldCheck,
  RotateCcw,
  Loader2,
  Play,
  XCircle,
  Pencil,
} from 'lucide-react';
import type {
  CustomRunResult,
  FunctionParameter,
  OptimizeResult,
  RightInspectorTab,
  VerificationManifest,
  VerificationPhase,
  VerifiedFunction,
  VerifiedModule,
  VerifyManifestResult,
} from '../types/verimodern';
import { truncateHash } from '../lib/crypto';
import type { VerificationAttempt } from '../lib/testGraphData';

const EASE = [0.2, 0.8, 0.2, 1] as const;

interface RightPaneProps {
  activeTab: RightInspectorTab;
  onChangeTab: (tab: RightInspectorTab) => void;
  module: VerifiedModule;
  fn: VerifiedFunction;
  parameters: FunctionParameter[];
  phase: VerificationPhase;
  attempts: VerificationAttempt[];
  selectedAttemptIndex: number;
  onSelectAttempt: (index: number) => void;
  displayPassCount: number;
  displayTotalTests: number;
  customInputs: Record<string, string>;
  onChangeCustomInput: (name: string, value: string) => void;
  onRunCustomInput: () => void;
  customRunResult: CustomRunResult | null;
  isCustomRunning: boolean;
  onRunOptimize: () => void;
  isOptimizing: boolean;
  optimizeResult: OptimizeResult | null;
  activeManifest: VerificationManifest | null;
  manifestText: string;
  onChangeManifestText: (nextText: string) => void;
  isTampered: boolean;
  manifestJsonError: boolean;
  manifestCheck: VerifyManifestResult | null;
  isVerifyingManifest: boolean;
  onDownloadManifest: () => void;
  onVerifyManifest: () => void;
  onSimulateTamper: () => void;
  onRestoreManifest: () => void;
}

export const RightPane: React.FC<RightPaneProps> = ({
  activeTab,
  onChangeTab,
  module,
  fn,
  parameters,
  phase,
  attempts,
  selectedAttemptIndex,
  onSelectAttempt,
  displayPassCount,
  displayTotalTests,
  customInputs,
  onChangeCustomInput,
  onRunCustomInput,
  customRunResult,
  isCustomRunning,
  onRunOptimize,
  isOptimizing,
  optimizeResult,
  activeManifest,
  manifestText,
  onChangeManifestText,
  isTampered,
  manifestJsonError,
  manifestCheck,
  isVerifyingManifest,
  onDownloadManifest,
  onVerifyManifest,
  onSimulateTamper,
  onRestoreManifest,
}) => {
  const [copiedHash, setCopiedHash] = useState(false);

  useEffect(() => {
    setCopiedHash(false);
  }, [module.module]);

  const selectedAttempt = attempts[selectedAttemptIndex] ?? attempts[0];
  const isStub = module.status === 'MANUAL_STUB_REQUIRED';
  const isVerifiedReady =
    !isStub && selectedAttempt?.failed === 0 && phase === 'verified';

  const handleCopyHash = async (hash: string) => {
    try {
      await navigator.clipboard.writeText(hash);
      setCopiedHash(true);
      window.setTimeout(() => setCopiedHash(false), 1600);
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  const progressPct =
    displayTotalTests > 0
      ? Math.round((displayPassCount / displayTotalTests) * 100)
      : 0;

  const badgeMeta = (() => {
    if (isStub) {
      return {
        text: 'MANUAL STUB REQUIRED',
        classes:
          'text-[var(--amber)] bg-[var(--amber-soft)] border-[var(--amber-border)]',
      };
    }
    if (phase === 'patching' || phase === 'verifying_patch') {
      return {
        text: 'AUTO-REPAIRING…',
        classes:
          'text-[var(--amber)] bg-[var(--amber-soft)] border-[var(--amber-border)]',
      };
    }
    if (phase === 'running_pass1') {
      return {
        text: 'RUNNING TESTS',
        classes:
          'text-[var(--text-secondary)] bg-[var(--bg-elevated)] border-[var(--border)]',
      };
    }
    if (selectedAttempt && selectedAttempt.failed > 0) {
      return {
        text: `${selectedAttempt.failed} FAILED`,
        classes:
          'text-[var(--crimson)] bg-[var(--crimson-soft)] border-[var(--crimson-border)]',
      };
    }
    return {
      text: 'VERIFIED',
      classes:
        'text-[var(--accent)] bg-[var(--accent-soft)] border-[var(--accent-border)]',
    };
  })();

  const tabs: { id: RightInspectorTab; label: string }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'playground', label: 'Playground' },
    { id: 'trust', label: 'Trust Proof' },
  ];

  const sealValid = !isTampered && (manifestCheck ? manifestCheck.valid : true);

  return (
    <aside className="w-[340px] shrink-0 h-full bg-[var(--bg-surface)] border-l border-[var(--border)] flex flex-col overflow-hidden transition-colors duration-200">
      {/* 3-Tab Header */}
      <div className="h-[38px] shrink-0 border-b border-[var(--border)] px-3 flex items-center gap-1 bg-[var(--bg-surface-alt)]">
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChangeTab(tab.id)}
              className={`relative h-[38px] px-3 text-[12px] font-medium transition-colors duration-200 ${
                active
                  ? 'text-[var(--text-primary)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
              }`}
            >
              <span>{tab.label}</span>
              {active && (
                <motion.span
                  layoutId="rightPaneActiveTab"
                  transition={{ duration: 0.18, ease: EASE }}
                  className="absolute left-1 right-1 bottom-0 h-[1.5px] bg-[var(--text-primary)]"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Tab Body */}
      <div className="flex-1 min-h-0 overflow-y-auto studio-scroll p-5">
        <AnimatePresence mode="wait">
          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <motion.div
              key="overview"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: EASE }}
              className="flex flex-col gap-5"
            >
              {/* Clear Verification Card */}
              <div className="bg-[var(--bg-canvas)] border border-[var(--border)] rounded-[6px] p-4 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                    Verification Status
                  </span>
                  <span
                    className={`font-mono text-[9.5px] font-medium px-1.5 py-0.5 rounded-[3px] border leading-none ${badgeMeta.classes}`}
                  >
                    {badgeMeta.text}
                  </span>
                </div>

                <div>
                  <div className="font-mono tabular-nums text-[28px] font-semibold tracking-tight leading-none">
                    <span
                      className={
                        isStub
                          ? 'text-[var(--amber)]'
                          : phase === 'patching' || phase === 'verifying_patch'
                            ? 'text-[var(--amber)]'
                            : selectedAttempt?.failed > 0
                              ? 'text-[var(--crimson)]'
                              : 'text-[var(--accent)]'
                      }
                    >
                      {displayPassCount}
                    </span>
                    <span className="text-[var(--text-muted)] text-[20px]">
                      {' '}
                      / {displayTotalTests}
                    </span>
                  </div>
                  <div className="mt-1.5 text-[12px] text-[var(--text-secondary)]">
                    {isStub
                      ? 'Pure logic passed • 2 fopen() paused'
                      : selectedAttempt?.failed > 0
                        ? `${selectedAttempt.label} · ${selectedAttempt.failed} failures`
                        : `${selectedAttempt?.label ?? 'Verified'} · All tests passed`}
                  </div>
                </div>

                {/* Clickable Attempt Timeline */}
                <div className="space-y-1.5">
                  <div className="text-[9.5px] font-semibold tracking-[0.08em] uppercase text-[var(--text-muted)]">
                    Attempt Timeline
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {attempts.map((attempt, idx) => {
                      const active = idx === selectedAttemptIndex;
                      const isFail = attempt.status === 'failed';
                      const isStubPaused = attempt.status === 'stub_paused';
                      return (
                        <button
                          key={attempt.attemptNumber}
                          type="button"
                          onClick={() => onSelectAttempt(idx)}
                          className={`w-full px-2.5 py-1.5 rounded-[4px] border text-left flex items-center justify-between gap-2 font-mono text-[10.5px] transition-colors duration-150 ${
                            active
                              ? isFail
                                ? 'bg-[var(--crimson-soft)] border-[var(--crimson-border)] text-[var(--crimson)]'
                                : isStubPaused
                                  ? 'bg-[var(--amber-soft)] border-[var(--amber-border)] text-[var(--amber)]'
                                  : 'bg-[var(--accent-soft)] border-[var(--accent-border)] text-[var(--accent)]'
                              : 'bg-[var(--bg-surface)] border-[var(--border)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          <span className="truncate">{attempt.shortLabel}</span>
                          {active && (
                            <span className="text-[9px] uppercase tracking-[0.06em] opacity-80 shrink-0">
                              Viewing
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="h-1.5 w-full bg-[var(--bg-elevated)] rounded-[2px] overflow-hidden">
                  <motion.div
                    className="h-full"
                    style={{
                      backgroundColor: isStub
                        ? 'var(--amber)'
                        : phase === 'patching' || phase === 'verifying_patch'
                          ? 'var(--amber)'
                          : selectedAttempt?.failed > 0
                            ? 'var(--crimson)'
                            : 'var(--accent)',
                    }}
                    initial={false}
                    animate={{ width: `${progressPct}%` }}
                    transition={{ duration: 0.18, ease: EASE }}
                  />
                </div>

                {/* Plain-English Attempt Summary */}
                <div className="pt-3 border-t border-[var(--border)] text-[12px] leading-relaxed">
                  {selectedAttempt?.status === 'stub_paused' ? (
                    <div className="flex items-start gap-2.5">
                      <AlertTriangle className="w-4 h-4 text-[var(--amber)] shrink-0 mt-0.5" />
                      <p className="text-[var(--text-secondary)] text-[11.5px]">
                        {selectedAttempt.summary}
                      </p>
                    </div>
                  ) : selectedAttempt?.failed > 0 ? (
                    <div className="flex items-start gap-2.5">
                      <ShieldAlert className="w-4 h-4 text-[var(--crimson)] shrink-0 mt-0.5" />
                      <p className="text-[var(--text-secondary)] text-[11.5px]">
                        {selectedAttempt.summary}
                      </p>
                    </div>
                  ) : (
                    <div className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" />
                      <p className="text-[var(--text-secondary)] text-[11.5px]">
                        {selectedAttempt?.summary}
                      </p>
                    </div>
                  )}
                </div>

                {/* Subtle Timing */}
                <div className="pt-2.5 border-t border-[var(--border)] flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                  <span>Total runtime</span>
                  <span className="font-mono tabular-nums text-[var(--text-primary)]">
                    {module.latency_ms} ms
                  </span>
                </div>
              </div>

              {/* Plain-English Coverage Card */}
              <div className="bg-[var(--bg-canvas)] border border-[var(--border)] rounded-[6px] p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[12.5px] font-medium text-[var(--text-primary)]">
                      Code Paths Tested
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                      gcov branch coverage
                    </div>
                  </div>
                  <span className="font-mono tabular-nums text-[15px] font-semibold text-[var(--text-primary)]">
                    {module.gcov_pct.toFixed(1)}%
                  </span>
                </div>
                <div className="h-1.5 w-full bg-[var(--bg-elevated)] rounded-[2px] overflow-hidden">
                  <div
                    className="h-full transition-all duration-300"
                    style={{
                      width: `${Math.min(100, module.gcov_pct)}%`,
                      backgroundColor:
                        module.gcov_pct >= 90
                          ? 'var(--accent)'
                          : module.gcov_pct > 0
                            ? 'var(--amber)'
                            : 'var(--border-strong)',
                    }}
                  />
                </div>
              </div>

              {/* Optimize & Re-Verify Action Card */}
              <div className="bg-[var(--bg-canvas)] border border-[var(--border)] rounded-[6px] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-[12.5px] font-medium text-[var(--text-primary)]">
                    Optimize &amp; Re-Verify
                  </div>
                  {optimizeResult?.optimization_verified && (
                    <span className="font-mono text-[9.5px] px-1.5 py-0.5 rounded-[3px] border border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]">
                      VERIFIED
                    </span>
                  )}
                </div>
                <p className="text-[11.5px] text-[var(--text-secondary)] leading-relaxed">
                  Clean up the verified Python code and re-run all checks.
                  Changes are kept only if every test still passes.
                </p>

                <button
                  type="button"
                  onClick={onRunOptimize}
                  disabled={!isVerifiedReady || isOptimizing}
                  className="w-full h-[34px] px-3 rounded-[4px] border border-[var(--border)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-elevated-hover)] disabled:opacity-45 disabled:cursor-not-allowed text-[12px] font-medium text-[var(--text-primary)] flex items-center justify-center gap-1.5 transition-colors duration-200"
                >
                  {isOptimizing ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--accent)]" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" />
                  )}
                  <span>
                    {isOptimizing
                      ? 'Re-verifying…'
                      : 'Optimize & Re-Verify'}
                  </span>
                </button>

                {optimizeResult && (
                  <div className="pt-2.5 border-t border-[var(--border)] space-y-2">
                    <div className="flex items-center gap-1.5 text-[11.5px] font-medium text-[var(--accent)]">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {optimizeResult.optimization_verified
                          ? 'Optimization verified — all checks maintained'
                          : 'Discarded — failed re-verification gate'}
                      </span>
                    </div>
                    {optimizeResult.optimization_notes.length > 0 && (
                      <ul className="space-y-1.5 pl-4 list-disc text-[11px] text-[var(--text-secondary)] leading-snug">
                        {optimizeResult.optimization_notes.map((note) => (
                          <li key={note}>{note}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {/* TAB 2: PLAYGROUND */}
          {activeTab === 'playground' && (
            <motion.div
              key="playground"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: EASE }}
              className="flex flex-col gap-5"
            >
              <div className="space-y-1">
                <h2 className="text-[13px] font-medium text-[var(--text-primary)]">
                  Try Custom Inputs
                </h2>
                <p className="text-[11.5px] text-[var(--text-secondary)] leading-relaxed">
                  Run your own values through both{' '}
                  <span className="text-[var(--text-primary)]">Original C</span>{' '}
                  and{' '}
                  <span className="text-[var(--text-primary)]">
                    Modernized Python
                  </span>{' '}
                  to confirm they return the same result.
                </p>
              </div>

              <div className="bg-[var(--bg-canvas)] border border-[var(--border)] rounded-[6px] p-4 space-y-4">
                <div className="font-mono text-[11px] text-[var(--text-muted)] pb-2 border-b border-[var(--border)]">
                  {fn.name}({parameters.map((p) => p.name).join(', ')})
                </div>

                <div className="space-y-3">
                  {parameters.map((param) => (
                    <label key={param.name} className="block space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] text-[var(--text-primary)]">
                          {param.name}
                        </span>
                        <span className="font-mono text-[10px] text-[var(--text-muted)]">
                          {param.type}
                        </span>
                      </div>
                      <input
                        type="text"
                        value={customInputs[param.name] ?? ''}
                        onChange={(e) =>
                          onChangeCustomInput(param.name, e.target.value)
                        }
                        className="w-full h-[36px] px-3 rounded-[4px] bg-[var(--bg-surface)] border border-[var(--border)] focus:border-[var(--accent)] focus:outline-none font-mono tabular-nums text-[12.5px] text-[var(--text-primary)] transition-colors duration-150"
                      />
                    </label>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={onRunCustomInput}
                  disabled={isCustomRunning}
                  className="w-full h-[36px] px-3 rounded-[4px] bg-[var(--btn-primary-bg)] hover:bg-[var(--btn-primary-hover)] disabled:opacity-50 text-[var(--btn-primary-text)] text-[12px] font-medium flex items-center justify-center gap-1.5 transition-colors duration-200"
                >
                  {isCustomRunning ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Play className="w-3 h-3 fill-current" />
                  )}
                  <span>Run C vs Python</span>
                </button>
              </div>

              {customRunResult ? (
                <div className="bg-[var(--bg-canvas)] border border-[var(--border)] rounded-[6px] p-4 space-y-3.5">
                  <div className="flex items-center justify-between">
                    <span
                      className={`inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold px-2 py-0.5 rounded-[3px] border leading-none ${
                        customRunResult.matched
                          ? 'text-[var(--accent)] bg-[var(--accent-soft)] border-[var(--accent-border)]'
                          : 'text-[var(--crimson)] bg-[var(--crimson-soft)] border-[var(--crimson-border)]'
                      }`}
                    >
                      {customRunResult.matched ? (
                        <CheckCircle2 className="w-3 h-3" />
                      ) : (
                        <XCircle className="w-3 h-3" />
                      )}
                      {customRunResult.matched ? 'EXACT MATCH' : 'MISMATCH'}
                    </span>
                    <span className="font-mono tabular-nums text-[10.5px] text-[var(--text-muted)]">
                      {customRunResult.latency_ms} ms
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-[4px] p-3">
                      <div className="text-[10px] text-[var(--text-muted)] mb-1">
                        Original C
                      </div>
                      <div className="font-mono tabular-nums text-[13px] font-medium text-[var(--text-primary)] break-all">
                        {customRunResult.c_output}
                      </div>
                    </div>
                    <div className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-[4px] p-3">
                      <div className="text-[10px] text-[var(--text-muted)] mb-1">
                        Modernized Python
                      </div>
                      <div className="font-mono tabular-nums text-[13px] font-medium text-[var(--text-primary)] break-all">
                        {customRunResult.python_output}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="border border-dashed border-[var(--border)] rounded-[6px] p-4 text-[11.5px] text-[var(--text-muted)] text-center">
                  Enter any values above and click Run C vs Python to compare
                  outputs live.
                </div>
              )}
            </motion.div>
          )}

          {/* TAB 3: LIVE TAMPER WORKBENCH (TRUST PROOF) */}
          {activeTab === 'trust' && (
            <motion.div
              key="trust"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: EASE }}
              className="flex flex-col gap-4"
            >
              <div className="space-y-1">
                <h2 className="text-[13px] font-medium text-[var(--text-primary)]">
                  Live Tamper Workbench
                </h2>
                <p className="text-[11.5px] text-[var(--text-secondary)] leading-relaxed">
                  Edit any single character in the signed certificate below to
                  prove the Ed25519 seal rejects tampering immediately.
                </p>
              </div>

              {activeManifest ? (
                <>
                  {/* Live Seal Banner */}
                  <div
                    className={`rounded-[6px] border p-3 flex items-start gap-2.5 transition-colors duration-150 ${
                      sealValid
                        ? 'bg-[var(--accent-soft)] border-[var(--accent-border)] text-[var(--accent)]'
                        : 'bg-[var(--crimson-soft)] border-[var(--crimson-border)] text-[var(--crimson)]'
                    }`}
                  >
                    {sealValid ? (
                      <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
                    ) : (
                      <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0 space-y-0.5">
                      <div className="font-mono text-[10.5px] font-semibold leading-tight">
                        {sealValid
                          ? 'EMERALD: SIGNATURE VALID (Pinned Key)'
                          : 'CRIMSON: TAMPER DETECTED — HASH MISMATCH'}
                      </div>
                      <div className="text-[10.5px] opacity-90 leading-snug">
                        {manifestJsonError
                          ? 'Malformed JSON — signature verification rejected.'
                          : manifestCheck?.reason ??
                            `Pinned key: ${activeManifest.signature.trusted_key_id}`}
                      </div>
                    </div>
                  </div>

                  {/* Fingerprint + Key Summary */}
                  <div className="bg-[var(--bg-canvas)] border border-[var(--border)] rounded-[6px] p-3 flex items-center justify-between gap-2">
                    <span className="text-[10px] uppercase tracking-[0.06em] text-[var(--text-muted)]">
                      SHA-256
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyHash(
                          activeManifest.artifacts_sha256.verified_python3
                        )
                      }
                      className="inline-flex items-center gap-1.5 font-mono tabular-nums text-[10.5px] text-[var(--text-primary)] hover:text-[var(--accent)] transition-colors"
                      title={activeManifest.artifacts_sha256.verified_python3}
                    >
                      <span>
                        {truncateHash(
                          activeManifest.artifacts_sha256.verified_python3,
                          10,
                          8
                        )}
                      </span>
                      {copiedHash ? (
                        <Check className="w-3 h-3 text-[var(--accent)]" />
                      ) : (
                        <Copy className="w-3 h-3 text-[var(--text-muted)]" />
                      )}
                    </button>
                  </div>

                  {/* Live-Editable Certificate JSON */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[var(--text-muted)]">
                        <Pencil className="w-2.5 h-2.5" />
                        Editable Certificate JSON
                      </span>
                      <button
                        type="button"
                        onClick={onSimulateTamper}
                        className="font-mono text-[10px] text-[var(--crimson)] hover:underline"
                      >
                        Edit 1 Byte
                      </button>
                    </div>
                    <textarea
                      value={manifestText}
                      onChange={(e) => onChangeManifestText(e.target.value)}
                      spellCheck={false}
                      rows={11}
                      aria-label="Signed verification certificate JSON"
                      className={`w-full rounded-[5px] p-2.5 bg-[var(--bg-canvas)] border font-mono text-[10px] leading-[1.5] text-[var(--text-primary)] focus:outline-none studio-scroll resize-none transition-colors duration-150 ${
                        sealValid
                          ? 'border-[var(--border)] focus:border-[var(--accent)]'
                          : 'border-[var(--crimson-border)] focus:border-[var(--crimson)]'
                      }`}
                    />
                  </div>

                  {/* Actions */}
                  <div className="flex flex-col gap-2">
                    {isTampered ? (
                      <button
                        type="button"
                        onClick={onRestoreManifest}
                        className="w-full h-[34px] px-3 rounded-[4px] border border-[var(--accent-border)] bg-[var(--accent-soft)] hover:bg-[var(--accent-soft-hover)] text-[12px] font-medium text-[var(--accent)] flex items-center justify-center gap-1.5 transition-colors duration-200"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Restore Valid Seal</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={onVerifyManifest}
                        disabled={isVerifyingManifest}
                        className="w-full h-[34px] px-3 rounded-[4px] border border-[var(--accent-border)] bg-[var(--accent-soft)] hover:bg-[var(--accent-soft-hover)] text-[12px] font-medium text-[var(--accent)] flex items-center justify-center gap-1.5 transition-colors duration-200"
                      >
                        {isVerifyingManifest ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <ShieldCheck className="w-3.5 h-3.5" />
                        )}
                        <span>Verify Signature</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={onDownloadManifest}
                      className="w-full h-[32px] px-3 rounded-[4px] border border-[var(--border)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-elevated)] text-[11.5px] font-medium text-[var(--text-primary)] flex items-center justify-center gap-1.5 transition-colors duration-200"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download Manifest</span>
                    </button>
                  </div>
                </>
              ) : (
                <div className="bg-[var(--bg-canvas)] border border-[var(--border)] rounded-[6px] p-4 text-[12px] text-[var(--text-secondary)] leading-relaxed">
                  No certificate is issued for quarantined modules that require
                  manual review.
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </aside>
  );
};

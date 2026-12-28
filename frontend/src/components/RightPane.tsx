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
} from 'lucide-react';
import type {
  CustomRunResult,
  FunctionParameter,
  OptimizeResult,
  VerificationManifest,
  VerificationPhase,
  VerifiedFunction,
  VerifiedModule,
  VerifyManifestResult,
} from '../types/verimodern';
import { truncateHash } from '../lib/crypto';

type InspectorTab = 'overview' | 'playground' | 'trust';

interface RightPaneProps {
  module: VerifiedModule;
  fn: VerifiedFunction;
  parameters: FunctionParameter[];
  phase: VerificationPhase;
  displayPassCount: number;
  customInputs: Record<string, string>;
  onChangeCustomInput: (name: string, value: string) => void;
  onRunCustomInput: () => void;
  customRunResult: CustomRunResult | null;
  isCustomRunning: boolean;
  onRunOptimize: () => void;
  isOptimizing: boolean;
  optimizeResult: OptimizeResult | null;
  activeManifest: VerificationManifest | null;
  isTampered: boolean;
  manifestCheck: VerifyManifestResult | null;
  isVerifyingManifest: boolean;
  onDownloadManifest: () => void;
  onVerifyManifest: () => void;
  onSimulateTamper: () => void;
  onRestoreManifest: () => void;
}

export const RightPane: React.FC<RightPaneProps> = ({
  module,
  fn,
  parameters,
  phase,
  displayPassCount,
  customInputs,
  onChangeCustomInput,
  onRunCustomInput,
  customRunResult,
  isCustomRunning,
  onRunOptimize,
  isOptimizing,
  optimizeResult,
  activeManifest,
  isTampered,
  manifestCheck,
  isVerifyingManifest,
  onDownloadManifest,
  onVerifyManifest,
  onSimulateTamper,
  onRestoreManifest,
}) => {
  const [activeTab, setActiveTab] = useState<InspectorTab>('overview');
  const [copiedHash, setCopiedHash] = useState(false);

  useEffect(() => {
    setCopiedHash(false);
  }, [module.module]);

  // Keep user on Overview when a staged verification starts so they see it live
  useEffect(() => {
    if (phase === 'running_pass1') {
      setActiveTab('overview');
    }
  }, [phase]);

  const isStub = module.status === 'MANUAL_STUB_REQUIRED';
  const isVerifiedReady =
    !isStub && module.pass_count === 50 && phase === 'verified';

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
    module.total_tests > 0
      ? Math.round((displayPassCount / module.total_tests) * 100)
      : 0;

  const badgeMeta = (() => {
    if (isStub) {
      return {
        text: 'MANUAL REVIEW NEEDED',
        classes: 'text-[#F59E0B] bg-[#F59E0B]/10 border-[#F59E0B]/30',
      };
    }
    if (phase === 'counterexample_caught') {
      return {
        text: 'BUG CAUGHT',
        classes: 'text-[#EF4444] bg-[#EF4444]/10 border-[#EF4444]/30',
      };
    }
    if (phase === 'patching' || phase === 'verifying_patch') {
      return {
        text: 'AUTO-REPAIRING…',
        classes: 'text-[#F59E0B] bg-[#F59E0B]/10 border-[#F59E0B]/30',
      };
    }
    if (phase === 'running_pass1') {
      return {
        text: 'RUNNING TESTS',
        classes: 'text-[#A1A1AA] bg-[#18181B] border-[#222228]',
      };
    }
    return {
      text: 'VERIFIED',
      classes: 'text-[#10B981] bg-[#10B981]/10 border-[#10B981]/30',
    };
  })();

  const tabs: { id: InspectorTab; label: string }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'playground', label: 'Playground' },
    { id: 'trust', label: 'Trust Proof' },
  ];

  return (
    <aside className="w-[340px] shrink-0 h-full bg-[#111114] border-l border-[#222228] flex flex-col overflow-hidden">
      {/* 3-Tab Header */}
      <div className="h-[38px] shrink-0 border-b border-[#222228] px-3 flex items-center gap-1 bg-[#0D0D10]">
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`relative h-[38px] px-3 text-[12px] font-medium transition-colors duration-150 ${
                active ? 'text-[#FAFAFA]' : 'text-[#71717A] hover:text-[#D4D4D8]'
              }`}
            >
              <span>{tab.label}</span>
              {active && (
                <motion.span
                  layoutId="rightPaneActiveTab"
                  transition={{ duration: 0.15, ease: 'easeOut' }}
                  className="absolute left-1 right-1 bottom-0 h-[1.5px] bg-[#FAFAFA]"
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
              transition={{ duration: 0.14 }}
              className="flex flex-col gap-5"
            >
              {/* Clear Verification Card */}
              <div className="bg-[#09090B] border border-[#222228] rounded-[6px] p-4 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-[#A1A1AA]">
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
                          ? 'text-[#A1A1AA]'
                          : phase === 'counterexample_caught'
                            ? 'text-[#EF4444]'
                            : phase === 'patching' || phase === 'verifying_patch'
                              ? 'text-[#F59E0B]'
                              : 'text-[#10B981]'
                      }
                    >
                      {displayPassCount}
                    </span>
                    <span className="text-[#52525B] text-[20px]">
                      {' '}
                      / {module.total_tests}
                    </span>
                  </div>
                  <div className="mt-1.5 text-[12px] text-[#A1A1AA]">
                    {isStub
                      ? 'Paused safely before AI translation'
                      : 'Tests Passed'}
                  </div>
                </div>

                <div className="h-1.5 w-full bg-[#18181B] rounded-[2px] overflow-hidden">
                  <motion.div
                    className={`h-full ${
                      isStub
                        ? 'bg-[#F59E0B]/60'
                        : phase === 'counterexample_caught'
                          ? 'bg-[#EF4444]'
                          : phase === 'patching' || phase === 'verifying_patch'
                            ? 'bg-[#F59E0B]'
                            : 'bg-[#10B981]'
                    }`}
                    initial={false}
                    animate={{ width: `${progressPct}%` }}
                    transition={{ duration: 0.15 }}
                  />
                </div>

                {/* Plain-English Bug & Repair Summary */}
                <div className="pt-3 border-t border-[#222228] text-[12px] leading-relaxed">
                  {isStub ? (
                    <div className="flex items-start gap-2.5 text-[#F59E0B]">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <p className="text-[#D4D4D8]">
                        This file reads or writes to disk or the network (
                        <span className="font-mono text-[#F59E0B]">
                          {Array.from(
                            new Set(fn.side_effects.map((s) => s.call))
                          ).join(', ')}
                        </span>
                        ). It was quarantined so an engineer can wrap those
                        calls safely.
                      </p>
                    </div>
                  ) : phase === 'counterexample_caught' &&
                    module.counterexample ? (
                    <div className="flex items-start gap-2.5">
                      <ShieldAlert className="w-4 h-4 text-[#EF4444] shrink-0 mt-0.5" />
                      <div className="space-y-1">
                        <p className="text-[#EF4444] font-medium">
                          First draft produced a mismatch
                        </p>
                        <p className="text-[#A1A1AA] text-[11.5px]">
                          Expected{' '}
                          <span className="font-mono text-[#FAFAFA]">
                            {module.counterexample.c_output}
                          </span>
                          , got{' '}
                          <span className="font-mono text-[#EF4444]">
                            {module.counterexample.python_output_before_repair}
                          </span>
                          . Preparing automatic fix…
                        </p>
                      </div>
                    </div>
                  ) : module.counterexample ? (
                    <div className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                      <div className="space-y-1">
                        <p className="text-[#FAFAFA] font-medium">
                          Bug caught &amp; auto-repaired in{' '}
                          {module.repair_attempts} attempt
                        </p>
                        <p className="text-[#A1A1AA] text-[11.5px]">
                          {module.counterexample.diagnosis}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                      <p className="text-[#A1A1AA]">
                        Translated output matched the original C behavior across
                        every test case.
                      </p>
                    </div>
                  )}
                </div>

                {/* Subtle Timing */}
                <div className="pt-2.5 border-t border-[#222228] flex items-center justify-between text-[11px] text-[#71717A]">
                  <span>Total runtime</span>
                  <span className="font-mono tabular-nums text-[#D4D4D8]">
                    {module.latency_ms} ms
                  </span>
                </div>
              </div>

              {/* Plain-English Coverage Card */}
              <div className="bg-[#09090B] border border-[#222228] rounded-[6px] p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[12.5px] font-medium text-[#FAFAFA]">
                      Code Paths Tested
                    </div>
                    <div className="text-[11px] text-[#71717A] mt-0.5">
                      gcov branch coverage
                    </div>
                  </div>
                  <span className="font-mono tabular-nums text-[15px] font-semibold text-[#FAFAFA]">
                    {module.gcov_pct.toFixed(1)}%
                  </span>
                </div>
                <div className="h-1.5 w-full bg-[#18181B] rounded-[2px] overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      module.gcov_pct >= 90
                        ? 'bg-[#10B981]'
                        : module.gcov_pct > 0
                          ? 'bg-[#F59E0B]'
                          : 'bg-[#27272A]'
                    }`}
                    style={{ width: `${Math.min(100, module.gcov_pct)}%` }}
                  />
                </div>
              </div>

              {/* Optimize & Re-Verify Action Card */}
              <div className="bg-[#09090B] border border-[#222228] rounded-[6px] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-[12.5px] font-medium text-[#FAFAFA]">
                    Optimize &amp; Re-Verify
                  </div>
                  {optimizeResult?.optimization_verified && (
                    <span className="font-mono text-[9.5px] px-1.5 py-0.5 rounded-[3px] border border-[#10B981]/30 bg-[#10B981]/10 text-[#10B981]">
                      50/50 KEPT
                    </span>
                  )}
                </div>
                <p className="text-[11.5px] text-[#A1A1AA] leading-relaxed">
                  Clean up the verified Python code and re-run all 50 checks.
                  Changes are kept only if every test still passes.
                </p>

                <button
                  type="button"
                  onClick={onRunOptimize}
                  disabled={!isVerifiedReady || isOptimizing}
                  className="w-full h-[34px] px-3 rounded-[4px] border border-[#222228] bg-[#18181B] hover:bg-[#222228] disabled:opacity-40 disabled:cursor-not-allowed text-[12px] font-medium text-[#FAFAFA] flex items-center justify-center gap-1.5 transition-colors duration-150"
                >
                  {isOptimizing ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#10B981]" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5 text-[#10B981]" />
                  )}
                  <span>
                    {isOptimizing
                      ? 'Re-verifying 50/50…'
                      : 'Optimize & Re-Verify'}
                  </span>
                </button>

                {optimizeResult && (
                  <div className="pt-2.5 border-t border-[#222228] space-y-2">
                    <div className="flex items-center gap-1.5 text-[11.5px] font-medium text-[#10B981]">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {optimizeResult.optimization_verified
                          ? 'Optimization verified — 50/50 maintained'
                          : 'Discarded — failed 50/50 re-check'}
                      </span>
                    </div>
                    {optimizeResult.optimization_notes.length > 0 && (
                      <ul className="space-y-1.5 pl-4 list-disc text-[11px] text-[#A1A1AA] leading-snug">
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
              transition={{ duration: 0.14 }}
              className="flex flex-col gap-5"
            >
              <div className="space-y-1">
                <h2 className="text-[13px] font-medium text-[#FAFAFA]">
                  Try Custom Inputs
                </h2>
                <p className="text-[11.5px] text-[#A1A1AA] leading-relaxed">
                  Run your own values through both{' '}
                  <span className="text-[#D4D4D8]">Original C</span> and{' '}
                  <span className="text-[#D4D4D8]">Modernized Python</span> to
                  confirm they return the same result.
                </p>
              </div>

              <div className="bg-[#09090B] border border-[#222228] rounded-[6px] p-4 space-y-4">
                <div className="font-mono text-[11px] text-[#71717A] pb-2 border-b border-[#222228]">
                  {fn.name}({parameters.map((p) => p.name).join(', ')})
                </div>

                <div className="space-y-3">
                  {parameters.map((param) => (
                    <label key={param.name} className="block space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] text-[#FAFAFA]">
                          {param.name}
                        </span>
                        <span className="font-mono text-[10px] text-[#71717A]">
                          {param.type}
                        </span>
                      </div>
                      <input
                        type="text"
                        value={customInputs[param.name] ?? ''}
                        onChange={(e) =>
                          onChangeCustomInput(param.name, e.target.value)
                        }
                        className="w-full h-[36px] px-3 rounded-[4px] bg-[#111114] border border-[#222228] focus:border-[#FAFAFA]/40 focus:outline-none font-mono tabular-nums text-[12.5px] text-[#FAFAFA]"
                      />
                    </label>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={onRunCustomInput}
                  disabled={isCustomRunning}
                  className="w-full h-[36px] px-3 rounded-[4px] bg-[#FAFAFA] hover:bg-[#E4E4E7] disabled:opacity-50 text-[#09090B] text-[12px] font-medium flex items-center justify-center gap-1.5 transition-colors duration-150"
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
                <div className="bg-[#09090B] border border-[#222228] rounded-[6px] p-4 space-y-3.5">
                  <div className="flex items-center justify-between">
                    <span
                      className={`inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold px-2 py-0.5 rounded-[3px] border leading-none ${
                        customRunResult.matched
                          ? 'text-[#10B981] bg-[#10B981]/10 border-[#10B981]/30'
                          : 'text-[#EF4444] bg-[#EF4444]/10 border-[#EF4444]/35'
                      }`}
                    >
                      {customRunResult.matched ? (
                        <CheckCircle2 className="w-3 h-3" />
                      ) : (
                        <XCircle className="w-3 h-3" />
                      )}
                      {customRunResult.matched ? 'EXACT MATCH' : 'MISMATCH'}
                    </span>
                    <span className="font-mono tabular-nums text-[10.5px] text-[#71717A]">
                      {customRunResult.latency_ms} ms
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-[#111114] border border-[#222228] rounded-[4px] p-3">
                      <div className="text-[10px] text-[#71717A] mb-1">
                        Original C
                      </div>
                      <div className="font-mono tabular-nums text-[13px] font-medium text-[#FAFAFA] break-all">
                        {customRunResult.c_output}
                      </div>
                    </div>
                    <div className="bg-[#111114] border border-[#222228] rounded-[4px] p-3">
                      <div className="text-[10px] text-[#71717A] mb-1">
                        Modernized Python
                      </div>
                      <div className="font-mono tabular-nums text-[13px] font-medium text-[#FAFAFA] break-all">
                        {customRunResult.python_output}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="border border-dashed border-[#222228] rounded-[6px] p-4 text-[11.5px] text-[#71717A] text-center">
                  Enter any values above and click Run C vs Python to compare
                  outputs live.
                </div>
              )}
            </motion.div>
          )}

          {/* TAB 3: TRUST PROOF */}
          {activeTab === 'trust' && (
            <motion.div
              key="trust"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.14 }}
              className="flex flex-col gap-5"
            >
              <div className="space-y-1">
                <h2 className="text-[13px] font-medium text-[#FAFAFA]">
                  Ed25519 Certificate
                </h2>
                <p className="text-[11.5px] text-[#A1A1AA] leading-relaxed">
                  Every verified build is cryptographically signed so any
                  modification to code or results is immediately rejected.
                </p>
              </div>

              {activeManifest ? (
                <>
                  <div className="bg-[#09090B] border border-[#222228] rounded-[6px] p-4 space-y-4">
                    <div className="space-y-1.5">
                      <div className="text-[10px] uppercase tracking-[0.06em] text-[#71717A]">
                        SHA-256 Fingerprint
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyHash(
                            activeManifest.artifacts_sha256.verified_python3
                          )
                        }
                        className="w-full h-[34px] px-2.5 rounded-[4px] bg-[#111114] border border-[#222228] hover:border-[#3A3A44] flex items-center justify-between gap-2 transition-colors duration-150"
                        title={activeManifest.artifacts_sha256.verified_python3}
                      >
                        <span className="font-mono tabular-nums text-[11px] text-[#FAFAFA] truncate">
                          {truncateHash(
                            activeManifest.artifacts_sha256.verified_python3,
                            12,
                            10
                          )}
                        </span>
                        {copiedHash ? (
                          <Check className="w-3.5 h-3.5 text-[#10B981] shrink-0" />
                        ) : (
                          <Copy className="w-3.5 h-3.5 text-[#71717A] shrink-0" />
                        )}
                      </button>
                    </div>

                    <div className="space-y-1.5 pt-3 border-t border-[#222228]">
                      <div className="text-[10px] uppercase tracking-[0.06em] text-[#71717A]">
                        Pinned Key
                      </div>
                      <div className="inline-flex items-center gap-1.5 font-mono text-[10.5px] text-[#D4D4D8] bg-[#111114] border border-[#222228] rounded-[4px] px-2.5 py-1.5 w-full">
                        <ShieldCheck className="w-3.5 h-3.5 text-[#10B981] shrink-0" />
                        <span className="truncate">
                          {activeManifest.signature.trusted_key_id}
                        </span>
                      </div>
                    </div>

                    {isTampered && (
                      <div className="pt-3 border-t border-[#EF4444]/30 flex items-center justify-between font-mono text-[10.5px] text-[#EF4444]">
                        <span>Altered coverage field</span>
                        <span className="tabular-nums">
                          {activeManifest.gcov_c_branch_coverage_pct.toFixed(1)}%
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Verification Result */}
                  <AnimatePresence mode="wait">
                    {manifestCheck && (
                      <motion.div
                        key={manifestCheck.valid ? 'valid' : 'invalid'}
                        initial={{ opacity: 0, y: -3 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 3 }}
                        transition={{ duration: 0.15 }}
                        className={`rounded-[6px] border p-3.5 flex items-start gap-2.5 ${
                          manifestCheck.valid
                            ? 'bg-[#10B981]/10 border-[#10B981]/35 text-[#10B981]'
                            : 'bg-[#EF4444]/10 border-[#EF4444]/40 text-[#EF4444]'
                        }`}
                      >
                        {manifestCheck.valid ? (
                          <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
                        ) : (
                          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0 space-y-0.5">
                          <div className="font-mono text-[11px] font-semibold">
                            {manifestCheck.valid
                              ? 'SIGNATURE VALID'
                              : 'TAMPER DETECTED — REJECTED'}
                          </div>
                          <div className="text-[11px] opacity-85 leading-snug">
                            {manifestCheck.reason}
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Actions */}
                  <div className="flex flex-col gap-2.5">
                    <button
                      type="button"
                      onClick={onVerifyManifest}
                      disabled={isVerifyingManifest}
                      className="w-full h-[36px] px-3 rounded-[4px] border border-[#10B981]/35 bg-[#10B981]/10 hover:bg-[#10B981]/20 text-[12px] font-medium text-[#10B981] flex items-center justify-center gap-1.5 transition-colors duration-150"
                    >
                      {isVerifyingManifest ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <ShieldCheck className="w-3.5 h-3.5" />
                      )}
                      <span>Verify Signature</span>
                    </button>

                    <button
                      type="button"
                      onClick={onDownloadManifest}
                      className="w-full h-[34px] px-3 rounded-[4px] border border-[#222228] bg-[#09090B] hover:bg-[#18181B] text-[12px] font-medium text-[#FAFAFA] flex items-center justify-center gap-1.5 transition-colors duration-150"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download Manifest</span>
                    </button>

                    {isTampered ? (
                      <button
                        type="button"
                        onClick={onRestoreManifest}
                        className="w-full h-[34px] px-3 rounded-[4px] border border-[#222228] bg-[#18181B] hover:bg-[#222228] text-[12px] font-medium text-[#FAFAFA] flex items-center justify-center gap-1.5 transition-colors duration-150"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Restore Original Manifest</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={onSimulateTamper}
                        className="w-full h-[34px] px-3 rounded-[4px] border border-[#EF4444]/35 bg-[#EF4444]/10 hover:bg-[#EF4444]/20 text-[12px] font-medium text-[#EF4444] flex items-center justify-center gap-1.5 transition-colors duration-150"
                      >
                        <ShieldAlert className="w-3.5 h-3.5" />
                        <span>Test Tamper Detection</span>
                      </button>
                    )}
                  </div>
                </>
              ) : (
                <div className="bg-[#09090B] border border-[#222228] rounded-[6px] p-4 text-[12px] text-[#A1A1AA] leading-relaxed">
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

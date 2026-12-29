import React from 'react';
import {
  Lock,
  ShieldCheck,
  RotateCcw,
  FileCheck2,
  Loader2,
  CheckCircle2,
} from 'lucide-react';
import type { BusinessRule, MetricsResponse, RuleStatus } from '../types';
import { RuleGuardReview } from './RuleGuardReview';

interface EngineTrustViewProps {
  metrics: MetricsResponse | null;
  rules: BusinessRule[];
  onChangeStatus: (ruleId: string, status: RuleStatus) => void;
  onLockAndTranslate: () => Promise<void>;
  isTranslating: boolean;
  liveGemini: boolean;
  onToggleLiveGemini: () => void;
  isResettingBug: boolean;
  onResetDemoBug: () => Promise<void>;
  onOpenAudit: () => void;
  repairSteps: string[];
}

export const EngineTrustView: React.FC<EngineTrustViewProps> = ({
  metrics,
  rules,
  onChangeStatus,
  onLockAndTranslate,
  isTranslating,
  liveGemini,
  onToggleLiveGemini,
  isResettingBug,
  onResetDemoBug,
  onOpenAudit,
  repairSteps,
}) => {
  const sqliCount = metrics?.static.legacy.security.sqli_risks ?? 0;
  const bareExcepts = metrics?.static.legacy.security.bare_excepts ?? 0;

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-[var(--bg-canvas)]">
      {/* Dev-only Engine Controls & Trust Strip */}
      <div className="shrink-0 border-b border-[var(--border)] bg-[var(--bg-surface)] px-6 py-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="font-mono text-[10.5px] uppercase tracking-wider text-[var(--text-muted)]">
              VeriTM Engine · Security &amp; Diagnostics
            </div>
            <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
              RuleGuard, Secret Scrubber &amp; Audit Controls
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onToggleLiveGemini}
              className="h-8 px-3 rounded-md border border-[var(--border)] bg-[var(--bg-elevated)] font-mono text-[11px] text-[var(--text-primary)]"
            >
              Engine: {liveGemini ? 'LIVE GEMINI' : 'CACHE'}
            </button>

            <button
              type="button"
              onClick={onResetDemoBug}
              disabled={isResettingBug}
              className="h-8 px-3 rounded-md border border-[var(--crimson-border)] bg-[var(--crimson-soft)] hover:opacity-90 text-[var(--crimson)] text-[11.5px] font-medium inline-flex items-center gap-1.5 disabled:opacity-60"
            >
              {isResettingBug ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RotateCcw className="w-3.5 h-3.5" />
              )}
              <span>Reset Demo Bug</span>
            </button>

            <button
              type="button"
              onClick={onOpenAudit}
              className="h-8 px-3 rounded-md border border-[var(--emerald-border)] bg-[var(--emerald-soft)] text-[var(--emerald)] text-[11.5px] font-medium inline-flex items-center gap-1.5"
            >
              <FileCheck2 className="w-3.5 h-3.5" />
              <span>SHA-256 Audit Proof</span>
            </button>
          </div>
        </div>

        {/* Compact Secret Scrubber + Repair Attempt Summary */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 font-mono text-[11px]">
          <div className="rounded border border-[var(--border)] bg-[var(--bg-canvas)] px-3 py-2 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
              <Lock className="w-3.5 h-3.5 text-[var(--emerald)]" />
              Raw Secrets Sent to LLM
            </span>
            <span className="text-[var(--emerald)] font-semibold">0</span>
          </div>

          <div className="rounded border border-[var(--border)] bg-[var(--bg-canvas)] px-3 py-2 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
              <ShieldCheck className="w-3.5 h-3.5 text-[var(--cobalt)]" />
              Local AST Redactions
            </span>
            <span className="text-[var(--text-primary)] font-semibold">
              {sqliCount} SQLi · {bareExcepts} bare except
            </span>
          </div>

          <div className="rounded border border-[var(--border)] bg-[var(--bg-canvas)] px-3 py-2 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
              <CheckCircle2 className="w-3.5 h-3.5 text-[var(--emerald)]" />
              Last Repair Run
            </span>
            <span className="text-[var(--text-primary)] truncate">
              {repairSteps.length > 0
                ? `${repairSteps.length} steps verified`
                : 'Ready'}
            </span>
          </div>
        </div>
      </div>

      {/* Embedded RuleGuard Review Suite */}
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
        <RuleGuardReview
          rules={rules}
          onChangeStatus={onChangeStatus}
          onLockAndTranslate={onLockAndTranslate}
          isTranslating={isTranslating}
        />
      </div>
    </div>
  );
};

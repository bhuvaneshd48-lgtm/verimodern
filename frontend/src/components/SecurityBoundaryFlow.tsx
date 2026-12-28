import React from 'react';
import {
  Lock,
  ShieldCheck,
  Cpu,
  Cloud,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileCode2,
} from 'lucide-react';
import type { VerifiedModule } from '../types/verimodern';
import { getScrubbedCCode } from '../lib/testGraphData';

interface SecurityBoundaryFlowProps {
  module: VerifiedModule;
  onInspectScrubbedCode: () => void;
}

export const SecurityBoundaryFlow: React.FC<SecurityBoundaryFlowProps> = ({
  module,
  onInspectScrubbedCode,
}) => {
  const secretCount = module.scrubbed_secrets.length;
  const stubCount = module.functions.reduce(
    (sum, fn) => sum + fn.side_effects.length,
    0
  );
  const scrubbedPreview = getScrubbedCCode(module)
    .split(/\r?\n/)
    .slice(0, 14)
    .join('\n');

  return (
    <div className="flex-1 min-h-0 overflow-y-auto studio-scroll home-dot-grid p-6">
      <div className="max-w-[1040px] mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="font-mono text-[10px] tracking-[0.08em] uppercase text-[var(--text-muted)]">
              Zero-Trust Execution Architecture • {module.module}
            </div>
            <h2 className="text-[18px] font-semibold tracking-tight text-[var(--text-primary)]">
              Live Data-Security Trust Boundary
            </h2>
            <p className="text-[12.5px] text-[var(--text-secondary)]">
              Raw source code and credentials remain strictly inside your local
              sandbox. Only redacted placeholders cross the firewall to Cloud AI.
            </p>
          </div>
          <button
            type="button"
            onClick={onInspectScrubbedCode}
            className="h-[32px] px-3 rounded-[4px] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] border border-[var(--border)] text-[11.5px] font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 shrink-0 transition-colors duration-150"
          >
            <FileCode2 className="w-3.5 h-3.5 text-[var(--amber)]" />
            <span>Compare Scrubbed C</span>
            <ArrowRight className="w-3 h-3 text-[var(--text-muted)]" />
          </button>
        </div>

        {/* 3-Zone Horizontal Architecture Diagram */}
        <div className="relative grid grid-cols-[1fr_230px_1fr] gap-0 items-stretch bg-[var(--bg-surface)] border border-[var(--border)] rounded-[6px] overflow-hidden">
          {/* ZONE 1: Local Machine (Trusted) */}
          <div className="p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Cpu className="w-4 h-4 text-[var(--accent)]" />
                <span className="text-[12.5px] font-semibold text-[var(--text-primary)]">
                  Zone 1: Local Machine
                </span>
              </div>
              <span className="font-mono text-[9.5px] px-1.5 py-0.5 rounded-[3px] border border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]">
                TRUSTED
              </span>
            </div>

            <div className="space-y-2.5">
              <ZoneItem
                icon={FileCode2}
                title="Raw Legacy C Source"
                detail={`${module.module} (${module.c_code.split(/\r?\n/).length} lines)`}
                tone="default"
              />
              <ZoneItem
                icon={Lock}
                title="Real Local Credentials"
                detail={
                  secretCount > 0
                    ? 'sk_live_payroll_9921a — never leaves host'
                    : 'No credential literals detected'
                }
                tone={secretCount > 0 ? 'amber' : 'default'}
              />
              <ZoneItem
                icon={Cpu}
                title="Unmodified C Binary"
                detail="gcc -O0 --coverage (real execution oracle)"
                tone="emerald"
              />
              <ZoneItem
                icon={ShieldCheck}
                title="Offline Docker Sandbox"
                detail="--network=none • --read-only • RAM tmpfs"
                tone="emerald"
              />
            </div>
          </div>

          {/* CENTER WALL: Zero-Leak Redaction Firewall */}
          <div className="relative border-x border-[var(--border)] bg-[var(--bg-surface-alt)] p-4 flex flex-col justify-between">
            {/* Subtle animated hairline packet tracks */}
            <svg
              className="pointer-events-none absolute inset-0 w-full h-full opacity-60"
              viewBox="0 0 230 300"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path
                d="M 0 110 L 230 110"
                stroke="var(--border-strong)"
                strokeWidth="1"
                strokeDasharray="3 4"
                fill="none"
              />
              <path
                d="M 0 190 L 230 190"
                stroke="var(--border-strong)"
                strokeWidth="1"
                strokeDasharray="3 4"
                fill="none"
              />
              <circle
                r="3"
                fill="var(--accent)"
                className="security-packet"
                style={{ offsetPath: 'path("M 0 110 L 230 110")' }}
              />
              <circle
                r="3"
                fill="var(--accent)"
                className="security-packet"
                style={{
                  offsetPath: 'path("M 0 190 L 230 190")',
                  animationDelay: '1.4s',
                }}
              />
            </svg>

            <div className="relative z-10 text-center space-y-1">
              <div className="inline-flex w-7 h-7 rounded-[4px] bg-[var(--bg-surface)] border border-[var(--border)] items-center justify-center">
                <ShieldCheck className="w-3.5 h-3.5 text-[var(--accent)]" />
              </div>
              <div className="text-[11px] font-semibold text-[var(--text-primary)] leading-tight">
                Zero-Leak Redaction Firewall
              </div>
              <div className="font-mono text-[9.5px] text-[var(--text-muted)]">
                AST Safety Gate
              </div>
            </div>

            <div className="relative z-10 space-y-2 my-4">
              <FirewallMetric
                label="Secrets Redacted"
                value={String(secretCount)}
                tone={secretCount > 0 ? 'amber' : 'emerald'}
              />
              <FirewallMetric
                label="Raw Keys Sent to Cloud"
                value="0 Bytes"
                tone="emerald"
              />
              <FirewallMetric
                label="Unsafe I/O Paused"
                value={`${stubCount} call${stubCount === 1 ? '' : 's'}`}
                tone={stubCount > 0 ? 'amber' : 'emerald'}
              />
            </div>

            <div className="relative z-10 text-center font-mono text-[9px] text-[var(--text-muted)] uppercase tracking-[0.06em]">
              Strict One-Way Sanitization
            </div>
          </div>

          {/* ZONE 2: Cloud AI (Untrusted / Scrubbed Only) */}
          <div className="p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Cloud className="w-4 h-4 text-[var(--text-secondary)]" />
                <span className="text-[12.5px] font-semibold text-[var(--text-primary)]">
                  Zone 2: Cloud AI
                </span>
              </div>
              <span className="font-mono text-[9.5px] px-1.5 py-0.5 rounded-[3px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]">
                SCRUBBED ONLY
              </span>
            </div>

            <div className="bg-[var(--bg-canvas)] border border-[var(--border)] rounded-[5px] overflow-hidden">
              <div className="h-[28px] px-2.5 border-b border-[var(--border)] bg-[var(--bg-surface-alt)] flex items-center justify-between">
                <span className="font-mono text-[9.5px] text-[var(--text-muted)]">
                  Sanitized Gemini Payload
                </span>
                <span className="inline-flex items-center gap-1 font-mono text-[9.5px] text-[var(--accent)]">
                  <CheckCircle2 className="w-2.5 h-2.5" />
                  Zero-Leak
                </span>
              </div>
              <pre className="p-3 font-mono text-[10px] leading-[1.55] text-[var(--text-primary)] overflow-x-auto max-h-[210px] studio-scroll">
                {scrubbedPreview.split('\n').map((line, i) => {
                  const hasPlaceholder = line.includes('__REDACTED_SECRET_');
                  return (
                    <div
                      key={i}
                      className={
                        hasPlaceholder
                          ? 'bg-[var(--amber-soft)] text-[var(--amber)] px-1 -mx-1 rounded-[2px]'
                          : ''
                      }
                    >
                      {line || ' '}
                    </div>
                  );
                })}
              </pre>
            </div>

            <div className="flex items-center gap-2 text-[11px] text-[var(--text-secondary)]">
              <Lock className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
              <span>
                Zero Data Retention boundary — candidate Python is always
                re-verified locally in Docker.
              </span>
            </div>
          </div>
        </div>

        {/* Side-Effect Quarantine Summary (when applicable) */}
        {stubCount > 0 && (
          <div className="bg-[var(--bg-surface)] border border-[var(--amber-border)] rounded-[6px] p-4 flex items-start gap-3">
            <AlertTriangle className="w-4 h-4 text-[var(--amber)] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="text-[12.5px] font-medium text-[var(--text-primary)]">
                Unsafe side-effect calls blocked from AI translation
              </div>
              <div className="font-mono text-[11px] text-[var(--amber)]">
                {module.functions
                  .flatMap((fn) =>
                    fn.side_effects.map(
                      (se) => `${se.call}() @ L${se.line} (${se.category})`
                    )
                  )
                  .join('  •  ')}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const ZoneItem: React.FC<{
  icon: React.ElementType;
  title: string;
  detail: string;
  tone: 'default' | 'emerald' | 'amber';
}> = ({ icon: Icon, title, detail, tone }) => (
  <div className="flex items-start gap-2.5 p-2.5 rounded-[4px] bg-[var(--bg-canvas)] border border-[var(--border)]">
    <Icon
      className="w-3.5 h-3.5 shrink-0 mt-0.5"
      style={{
        color:
          tone === 'emerald'
            ? 'var(--accent)'
            : tone === 'amber'
              ? 'var(--amber)'
              : 'var(--text-secondary)',
      }}
    />
    <div className="min-w-0">
      <div className="text-[11.5px] font-medium text-[var(--text-primary)] leading-tight">
        {title}
      </div>
      <div className="mt-0.5 font-mono text-[10px] text-[var(--text-muted)] truncate">
        {detail}
      </div>
    </div>
  </div>
);

const FirewallMetric: React.FC<{
  label: string;
  value: string;
  tone: 'emerald' | 'amber';
}> = ({ label, value, tone }) => (
  <div className="p-2 rounded-[4px] bg-[var(--bg-surface)] border border-[var(--border)] text-center">
    <div
      className="font-mono tabular-nums text-[12px] font-semibold"
      style={{ color: tone === 'emerald' ? 'var(--accent)' : 'var(--amber)' }}
    >
      {value}
    </div>
    <div className="text-[9.5px] text-[var(--text-secondary)] leading-tight mt-0.5">
      {label}
    </div>
  </div>
);

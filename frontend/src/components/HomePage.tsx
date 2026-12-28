import React from 'react';
import {
  ArrowRight,
  Lock,
  Cpu,
  ShieldCheck,
  Terminal,
} from 'lucide-react';

interface HomePageProps {
  onOpenWorkspace: () => void;
  onLoadPayrollDemo: () => void;
}

const PIPELINE_STEPS = [
  {
    index: '01',
    title: 'Local Secret Scrubber',
    detail: 'AST redaction before any AI call',
  },
  {
    index: '02',
    title: 'Gemini Translation',
    detail: 'Structured Python 3 + line map',
  },
  {
    index: '03',
    title: 'Docker C vs Python Oracle (50+ Inputs)',
    detail: 'Real gcc binary & gcov coverage',
  },
  {
    index: '04',
    title: 'Ed25519 Signed Proof',
    detail: 'SHA-256 tamper-evident manifest',
  },
];

const BENTO_FEATURES = [
  {
    icon: Lock,
    title: 'Zero-Leak Security',
    description:
      'Credentials and API keys are stripped locally via AST analysis before translation. The unmodified C source never leaves your zero-network sandbox.',
    meta: 'AST Scrubber • --network=none',
  },
  {
    icon: Cpu,
    title: 'Real Binary Proof',
    description:
      'Every function compiles with gcc -O0 --coverage and executes 50+ boundary and random vectors side-by-side against Python 3 to catch rounding and modulo bugs.',
    meta: 'gcc Oracle • gcov Branches',
  },
  {
    icon: ShieldCheck,
    title: 'Tamper-Evident Audit',
    description:
      'Artifacts, test vectors, and coverage reports are hashed with SHA-256 and signed with Ed25519. Flipping a single byte invalidates the certificate.',
    meta: 'Ed25519 • Pinned Public Key',
  },
];

export const HomePage: React.FC<HomePageProps> = ({
  onOpenWorkspace,
  onLoadPayrollDemo,
}) => {
  return (
    <div className="flex-1 min-h-0 overflow-y-auto studio-scroll home-dot-grid">
      <div className="max-w-[1100px] mx-auto px-8 py-14 flex flex-col gap-14">
        {/* Hero */}
        <section className="pt-4 space-y-6">
          <div className="inline-flex items-center gap-2 font-mono text-[11px] tracking-[0.08em] uppercase text-[var(--text-secondary)]">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)]" />
            <span>Differential Verification Engine • C → Python 3</span>
          </div>

          <div className="space-y-4 max-w-[780px]">
            <h1 className="text-[46px] leading-[1.08] font-semibold tracking-[-0.03em] text-[var(--text-primary)]">
              Never let AI grade its own homework.
            </h1>
            <p className="text-[16px] leading-[1.6] text-[var(--text-secondary)] max-w-[720px]">
              Compile unmodified legacy C against modernized Python 3 inside a
              zero-network Docker sandbox, auto-repair edge-case bugs, and
              export an Ed25519-signed proof.
            </p>
          </div>

          <div className="flex items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onOpenWorkspace}
              className="h-[40px] px-5 rounded-[6px] bg-[var(--btn-primary-bg)] hover:bg-[var(--btn-primary-hover)] text-[var(--btn-primary-text)] text-[13px] font-medium inline-flex items-center gap-2 transition-colors duration-200"
            >
              <span>Open Workspace</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onLoadPayrollDemo}
              className="h-[40px] px-5 rounded-[6px] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border)] text-[13px] font-medium inline-flex items-center gap-2 transition-colors duration-200"
            >
              <Terminal className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>Load Payroll Tax Demo</span>
            </button>
          </div>
        </section>

        {/* 4-Stage Pipeline Strip */}
        <section className="space-y-0">
          <div className="relative h-[2px] w-full bg-[var(--border)] overflow-hidden rounded-t-[6px]">
            <div
              className="pipeline-sweep-bar h-full w-[28%]"
              style={{
                background:
                  'linear-gradient(90deg, transparent, var(--sweep-color), transparent)',
              }}
            />
          </div>

          <div className="grid grid-cols-4 bg-[var(--bg-surface)] border-x border-b border-[var(--border)] rounded-b-[6px] divide-x divide-[var(--border)]">
            {PIPELINE_STEPS.map((step, idx) => (
              <div key={step.index} className="p-5 flex flex-col gap-2 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono tabular-nums text-[11px] font-medium text-[var(--accent)]">
                    {step.index}
                  </span>
                  {idx < PIPELINE_STEPS.length - 1 && (
                    <ArrowRight className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                  )}
                </div>
                <div className="text-[13px] font-medium text-[var(--text-primary)] leading-snug">
                  {step.title}
                </div>
                <div className="text-[11.5px] text-[var(--text-secondary)] leading-relaxed">
                  {step.detail}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 3-Column Bento Row */}
        <section className="grid grid-cols-3 gap-5">
          {BENTO_FEATURES.map(({ icon: Icon, title, description, meta }) => (
            <div
              key={title}
              className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-[6px] p-6 flex flex-col justify-between gap-6 transition-colors duration-200 hover:border-[var(--border-strong)]"
            >
              <div className="space-y-3.5">
                <div className="w-8 h-8 rounded-[5px] bg-[var(--bg-elevated)] border border-[var(--border)] flex items-center justify-center">
                  <Icon className="w-4 h-4 text-[var(--accent)]" />
                </div>
                <h2 className="text-[15px] font-semibold tracking-tight text-[var(--text-primary)]">
                  {title}
                </h2>
                <p className="text-[13px] leading-[1.6] text-[var(--text-secondary)]">
                  {description}
                </p>
              </div>
              <div className="pt-4 border-t border-[var(--border)] font-mono text-[10.5px] text-[var(--text-muted)]">
                {meta}
              </div>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
};

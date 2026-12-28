import React from 'react';
import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import type { ThemeMode } from './TopCommandBar';
import { CodeMatrixBg } from './CodeMatrixBg';

interface HomePageProps {
  theme: ThemeMode;
  onOpenWorkspace: () => void;
  onLoadPayrollDemo: () => void;
}

const EASE = [0.2, 0.8, 0.2, 1] as const;

export const HomePage: React.FC<HomePageProps> = ({
  theme,
  onOpenWorkspace,
  onLoadPayrollDemo,
}) => {
  return (
    <div className="relative flex-1 min-h-0 h-full w-full overflow-hidden flex items-center justify-center">
      {/* Subtle 60fps Live Coding Background */}
      <CodeMatrixBg theme={theme} />

      {/* Minimalist Centered Hero */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24, ease: EASE }}
        className="relative z-10 px-6 text-center flex flex-col items-center gap-6 select-none"
      >
        {/* Subtle Status Badge */}
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[var(--border)] bg-[var(--bg-surface)]/90 font-mono text-[10.5px] tracking-[0.12em] uppercase text-[var(--text-secondary)]">
          <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)]" />
          <span>C -&gt; PYTHON 3&nbsp;&nbsp;•&nbsp;&nbsp;VERIFIED</span>
        </div>

        {/* Brand Title */}
        <div className="space-y-3">
          <h1
            className="text-[56px] sm:text-[68px] leading-[1.0] text-[var(--text-primary)] tracking-[-0.04em]"
            style={{ fontWeight: 800 }}
          >
            VeriModern
          </h1>
          <p className="text-[19px] sm:text-[21px] font-medium tracking-[-0.015em] text-[var(--text-secondary)]">
            Legacy Code to Modern Code.
          </p>
        </div>

        {/* 3-word micro-line */}
        <p className="font-mono text-[11.5px] tracking-[0.06em] text-[var(--text-muted)]">
          Verified.&nbsp;&nbsp;Zero-Leak.&nbsp;&nbsp;Tamper-Proof.
        </p>

        {/* Primary CTA + Subtle Sample Link */}
        <div className="pt-2 flex flex-col items-center gap-3.5">
          <button
            type="button"
            onClick={onOpenWorkspace}
            className="h-[42px] px-6 rounded-[6px] bg-[var(--btn-primary-bg)] hover:bg-[var(--btn-primary-hover)] text-[var(--btn-primary-text)] text-[13.5px] font-medium inline-flex items-center gap-2 transition-colors duration-200"
          >
            <span>Open Workspace</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onLoadPayrollDemo}
            className="text-[12px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors duration-150 underline underline-offset-4 decoration-[var(--border-strong)]"
          >
            Load Sample
          </button>
        </div>
      </motion.div>
    </div>
  );
};

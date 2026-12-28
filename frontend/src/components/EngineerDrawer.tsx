import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Terminal, FileJson, GitCompare, Shield } from 'lucide-react';
import type { VerificationManifest, VerifiedModule } from '../types/verimodern';
import { MOCK_GCOV_TRACES, SANDBOX_FLAGS } from '../data/mockData';

interface EngineerDrawerProps {
  module: VerifiedModule;
  activeManifest: VerificationManifest | null;
  isLocalDemo: boolean;
}

type DrawerTab = 'manifest' | 'counterexample' | 'gcov' | 'sandbox';

const EASE = [0.2, 0.8, 0.2, 1] as const;

export const EngineerDrawer: React.FC<EngineerDrawerProps> = ({
  module,
  activeManifest,
  isLocalDemo,
}) => {
  const [tab, setTab] = useState<DrawerTab>('manifest');

  const tabs: { id: DrawerTab; label: string; icon: React.ElementType }[] = [
    { id: 'manifest', label: 'Raw Manifest JSON', icon: FileJson },
    { id: 'counterexample', label: 'Counterexample Diff', icon: GitCompare },
    { id: 'gcov', label: 'gcov Trace', icon: Terminal },
    { id: 'sandbox', label: 'Sandbox Flags', icon: Shield },
  ];

  const gcovTrace =
    MOCK_GCOV_TRACES[module.module] ??
    `File '${module.module}'\nBranches executed: ${module.gcov_pct.toFixed(1)}% (local demo preview)`;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 8 }}
      transition={{ duration: 0.2, ease: EASE }}
      className="h-[220px] shrink-0 border-t border-[var(--border)] bg-[var(--bg-surface)] flex flex-col overflow-hidden transition-colors duration-200"
    >
      {/* Tabs */}
      <div className="h-[34px] shrink-0 border-b border-[var(--border)] px-2 flex items-center justify-between gap-2 bg-[var(--bg-surface-alt)]">
        <div className="flex items-center gap-1">
          {tabs.map(({ id, label, icon: Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`flex items-center gap-1.5 px-2.5 h-[26px] rounded-[3px] text-[11px] font-medium transition-colors duration-150 ${
                  active
                    ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-strong)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                }`}
              >
                <Icon className="w-3 h-3" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-[3px] border border-[var(--border)] bg-[var(--bg-canvas)] text-[var(--text-muted)]">
          {isLocalDemo ? 'LOCAL DEMO MODE' : 'LIVE API'}
        </span>
      </div>

      {/* Tab Body */}
      <div className="flex-1 min-h-0 overflow-auto studio-scroll p-3 bg-[var(--bg-canvas)]">
        {tab === 'manifest' && (
          <pre className="font-mono text-[11px] leading-[1.55] text-[var(--text-primary)] whitespace-pre-wrap break-all">
            {activeManifest
              ? JSON.stringify(activeManifest, null, 2)
              : '// No signed manifest emitted: module quarantined by AST Security Gate.'}
          </pre>
        )}

        {tab === 'counterexample' && (
          <div>
            {module.counterexample ? (
              <div className="space-y-2.5">
                <div className="text-[11px] text-[var(--text-secondary)]">
                  {module.counterexample.diagnosis}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="p-2.5 bg-[var(--bg-surface)] border border-[var(--border)] rounded-[4px]">
                    <div className="text-[9.5px] uppercase tracking-[0.06em] text-[var(--text-muted)] mb-1">
                      Failing Inputs
                    </div>
                    <pre className="font-mono text-[11px] text-[var(--text-primary)]">
                      {JSON.stringify(module.counterexample.inputs, null, 2)}
                    </pre>
                  </div>
                  <div className="p-2.5 bg-[var(--bg-surface)] border border-[var(--crimson-border)] rounded-[4px]">
                    <div className="text-[9.5px] uppercase tracking-[0.06em] text-[var(--crimson)] mb-1">
                      Pass@1 Python (Mismatch)
                    </div>
                    <div className="font-mono tabular-nums text-[12px] text-[var(--crimson)]">
                      {module.counterexample.python_output_before_repair}
                    </div>
                    <div className="mt-1 font-mono tabular-nums text-[10px] text-[var(--text-secondary)]">
                      C oracle: {module.counterexample.c_output}
                    </div>
                  </div>
                  <div className="p-2.5 bg-[var(--bg-surface)] border border-[var(--accent-border)] rounded-[4px]">
                    <div className="text-[9.5px] uppercase tracking-[0.06em] text-[var(--accent)] mb-1">
                      Repaired Python (Match)
                    </div>
                    <div className="font-mono tabular-nums text-[12px] text-[var(--accent)]">
                      {module.counterexample.python_output_after_repair}
                    </div>
                    <div className="mt-1 font-mono tabular-nums text-[10px] text-[var(--text-secondary)]">
                      Attempt #{module.repair_attempts} resolved
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="font-mono text-[11px] text-[var(--text-secondary)]">
                No semantic counterexample recorded for {module.module}.
              </div>
            )}
          </div>
        )}

        {tab === 'gcov' && (
          <pre className="font-mono text-[11px] leading-[1.55] text-[var(--text-primary)] whitespace-pre-wrap">
            {gcovTrace}
          </pre>
        )}

        {tab === 'sandbox' && (
          <div className="space-y-2">
            <div className="font-mono text-[10.5px] text-[var(--text-secondary)]">
              Single locked-down ephemeral container invocation per verification
              batch:
            </div>
            <div className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-[4px] p-2.5 font-mono text-[11px] leading-[1.6] text-[var(--accent)]">
              <div>docker run \</div>
              {SANDBOX_FLAGS.map((flag, i) => (
                <div key={flag} className="pl-3">
                  {flag}
                  {i < SANDBOX_FLAGS.length - 1 ? ' \\' : ''}
                </div>
              ))}
              <div className="pl-3 text-[var(--text-primary)]">
                python3 /runner/verify_batch.py
              </div>
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
};

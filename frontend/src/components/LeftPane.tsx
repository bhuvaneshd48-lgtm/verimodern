import React from 'react';
import {
  ShieldCheck,
  Lock,
  Cpu,
  KeyRound,
  ChevronsLeft,
  ChevronsRight,
} from 'lucide-react';
import type { FunctionStatus, VerifiedFunction } from '../types/verimodern';

interface LeftPaneProps {
  functions: VerifiedFunction[];
  activeFunctionName: string;
  onSelectFunction: (name: string) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

function getStatusBadge(status: FunctionStatus | string): {
  label: string;
  pillClasses: string;
} {
  const normalized = String(status).toUpperCase();
  if (normalized === 'VERIFIED') {
    return {
      label: 'VERIFIED',
      pillClasses:
        'text-[var(--accent)] bg-[var(--accent-soft)] border-[var(--accent-border)]',
    };
  }
  if (normalized === 'AUTO-FIXED' || normalized === 'VERIFIED_AFTER_REPAIR') {
    return {
      label: 'AUTO-FIXED',
      pillClasses:
        'text-[var(--amber)] bg-[var(--amber-soft)] border-[var(--amber-border)]',
    };
  }
  if (normalized === 'MANUAL STUB REQUIRED' || normalized === 'MANUAL_STUB_REQUIRED') {
    return {
      label: 'STUB',
      pillClasses:
        'text-[var(--amber)] bg-[var(--amber-soft)] border-[var(--amber-border)]',
    };
  }
  return {
    label: 'REVIEW',
    pillClasses:
      'text-[var(--crimson)] bg-[var(--crimson-soft)] border-[var(--crimson-border)]',
  };
}

const SECURITY_CONTROLS = [
  { label: 'AST Scrubber', icon: ShieldCheck },
  { label: '--network=none', icon: Lock },
  { label: 'RAM-only tmpfs', icon: Cpu },
  { label: 'Pinned Ed25519', icon: KeyRound },
];

export const LeftPane: React.FC<LeftPaneProps> = ({
  functions,
  activeFunctionName,
  onSelectFunction,
  collapsed,
  onToggleCollapse,
}) => {
  if (collapsed) {
    return (
      <aside className="w-[38px] shrink-0 h-full bg-[var(--bg-surface)] border-r border-[var(--border)] flex flex-col items-center justify-between py-2 transition-colors duration-200">
        <button
          type="button"
          onClick={onToggleCollapse}
          className="w-7 h-7 rounded-[4px] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors duration-150"
          title="Expand Functions Sidebar"
          aria-label="Expand Functions Sidebar"
        >
          <ChevronsRight className="w-4 h-4" />
        </button>

        <span
          className="font-mono text-[9.5px] tracking-[0.14em] uppercase text-[var(--text-muted)] select-none"
          style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
        >
          Functions ({functions.length})
        </span>

        <ShieldCheck className="w-3.5 h-3.5 text-[var(--accent)]" />
      </aside>
    );
  }

  return (
    <aside className="w-[180px] shrink-0 h-full bg-[var(--bg-surface)] border-r border-[var(--border)] flex flex-col justify-between overflow-hidden transition-colors duration-200">
      {/* Upper: Function List */}
      <div className="flex flex-col min-h-0 flex-1">
        <div className="h-[36px] px-2.5 border-b border-[var(--border)] flex items-center justify-between gap-1 shrink-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-[9.5px] font-semibold tracking-[0.08em] text-[var(--text-secondary)] uppercase truncate">
              Functions
            </span>
            <span className="font-mono tabular-nums text-[9.5px] px-1 rounded-[2px] bg-[var(--bg-canvas)] border border-[var(--border)] text-[var(--text-secondary)]">
              {functions.length}
            </span>
          </div>
          <button
            type="button"
            onClick={onToggleCollapse}
            className="w-6 h-6 rounded-[3px] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors duration-150 shrink-0"
            title="Collapse sidebar"
            aria-label="Collapse sidebar"
          >
            <ChevronsLeft className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto studio-scroll p-1.5 space-y-1">
          {functions.map((fn) => {
            const active = fn.name === activeFunctionName;
            const badge = getStatusBadge(fn.status);
            return (
              <button
                key={fn.name}
                type="button"
                onClick={() => onSelectFunction(fn.name)}
                className={`w-full text-left px-2 py-2 rounded-[4px] border transition-colors duration-150 ${
                  active
                    ? 'bg-[var(--bg-elevated)] border-[var(--border-strong)]'
                    : 'bg-transparent border-transparent hover:bg-[var(--bg-elevated)]'
                }`}
                title={fn.name}
              >
                <div
                  className={`font-mono text-[10.5px] truncate ${
                    active
                      ? 'text-[var(--text-primary)] font-medium'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {fn.name}
                </div>
                <div className="mt-1.5 flex items-center justify-between gap-1">
                  <span className="font-mono tabular-nums text-[9.5px] text-[var(--text-muted)]">
                    L{fn.c_line_range[0]}–{fn.c_line_range[1]}
                  </span>
                  <span
                    className={`font-mono text-[8.5px] font-medium px-1 py-0.5 rounded-[2px] border leading-none ${badge.pillClasses}`}
                  >
                    {badge.label}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom: Compact Security Footer */}
      <div className="shrink-0 border-t border-[var(--border)] bg-[var(--bg-surface-alt)] px-2.5 py-2.5">
        <div className="text-[9px] font-semibold tracking-[0.08em] text-[var(--text-muted)] uppercase mb-1.5">
          Boundary
        </div>
        <ul className="space-y-1">
          {SECURITY_CONTROLS.map(({ label, icon: Icon }) => (
            <li
              key={label}
              className="flex items-center gap-1.5 font-mono text-[9.5px] text-[var(--text-secondary)]"
            >
              <Icon className="w-2.5 h-2.5 text-[var(--accent)] shrink-0" />
              <span className="truncate">{label}</span>
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
};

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

function getStatusDot(status: FunctionStatus): {
  label: string;
  pillClasses: string;
} {
  switch (status) {
    case 'Verified':
      return {
        label: 'VERIFIED',
        pillClasses: 'text-[#10B981] bg-[#10B981]/10 border-[#10B981]/30',
      };
    case 'Auto-Fixed':
      return {
        label: 'AUTO-FIXED',
        pillClasses: 'text-[#F59E0B] bg-[#F59E0B]/10 border-[#F59E0B]/30',
      };
    case 'Manual Stub Required':
      return {
        label: 'STUB',
        pillClasses: 'text-[#F59E0B] bg-[#F59E0B]/10 border-[#F59E0B]/30',
      };
    case 'Needs Review':
    default:
      return {
        label: 'REVIEW',
        pillClasses: 'text-[#EF4444] bg-[#EF4444]/10 border-[#EF4444]/30',
      };
  }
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
      <aside className="w-[38px] shrink-0 h-full bg-[#111114] border-r border-[#222228] flex flex-col items-center justify-between py-2">
        <button
          type="button"
          onClick={onToggleCollapse}
          className="w-7 h-7 rounded-[4px] flex items-center justify-center text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#18181B] transition-colors duration-150"
          title="Expand Functions Sidebar"
          aria-label="Expand Functions Sidebar"
        >
          <ChevronsRight className="w-4 h-4" />
        </button>

        <span
          className="font-mono text-[9.5px] tracking-[0.14em] uppercase text-[#71717A] select-none"
          style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
        >
          Functions ({functions.length})
        </span>

        <ShieldCheck className="w-3.5 h-3.5 text-[#10B981]" />
      </aside>
    );
  }

  return (
    <aside className="w-[180px] shrink-0 h-full bg-[#111114] border-r border-[#222228] flex flex-col justify-between overflow-hidden">
      {/* Upper: Function List */}
      <div className="flex flex-col min-h-0 flex-1">
        <div className="h-[36px] px-2.5 border-b border-[#222228] flex items-center justify-between gap-1 shrink-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-[9.5px] font-semibold tracking-[0.08em] text-[#A1A1AA] uppercase truncate">
              Functions
            </span>
            <span className="font-mono tabular-nums text-[9.5px] px-1 py-0.25 rounded-[2px] bg-[#09090B] border border-[#222228] text-[#A1A1AA]">
              {functions.length}
            </span>
          </div>
          <button
            type="button"
            onClick={onToggleCollapse}
            className="w-6 h-6 rounded-[3px] flex items-center justify-center text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#18181B] transition-colors duration-150 shrink-0"
            title="Collapse sidebar"
            aria-label="Collapse sidebar"
          >
            <ChevronsLeft className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto studio-scroll p-1.5 space-y-1">
          {functions.map((fn) => {
            const active = fn.name === activeFunctionName;
            const badge = getStatusDot(fn.status);
            return (
              <button
                key={fn.name}
                type="button"
                onClick={() => onSelectFunction(fn.name)}
                className={`w-full text-left px-2 py-2 rounded-[4px] border transition-colors duration-150 ${
                  active
                    ? 'bg-[#18181B] border-[#2E2E36]'
                    : 'bg-transparent border-transparent hover:bg-[#18181B]/60'
                }`}
                title={fn.name}
              >
                <div
                  className={`font-mono text-[10.5px] truncate ${
                    active ? 'text-[#FAFAFA] font-medium' : 'text-[#D4D4D8]'
                  }`}
                >
                  {fn.name}
                </div>
                <div className="mt-1.5 flex items-center justify-between gap-1">
                  <span className="font-mono tabular-nums text-[9.5px] text-[#71717A]">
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
      <div className="shrink-0 border-t border-[#222228] bg-[#0D0D10] px-2.5 py-2.5">
        <div className="text-[9px] font-semibold tracking-[0.08em] text-[#71717A] uppercase mb-1.5">
          Boundary
        </div>
        <ul className="space-y-1">
          {SECURITY_CONTROLS.map(({ label, icon: Icon }) => (
            <li
              key={label}
              className="flex items-center gap-1.5 font-mono text-[9.5px] text-[#A1A1AA]"
            >
              <Icon className="w-2.5 h-2.5 text-[#10B981] shrink-0" />
              <span className="truncate">{label}</span>
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
};

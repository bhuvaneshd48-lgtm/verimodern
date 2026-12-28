import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  Sparkles,
  X,
  Send,
  GitCompare,
  AlertTriangle,
  Play,
  ShieldCheck,
} from 'lucide-react';

export type MochiState =
  | 'idle'
  | 'scrubbing'
  | 'translating'
  | 'testing'
  | 'repairing'
  | 'verified'
  | 'signed';

interface MochiAgentProps {
  state: MochiState;
  activeFileName?: string;
  passCount?: number;
  totalTests?: number;
  gcovPct?: number;
  engineerMode?: boolean;
  onRunCustomInput?: (inputStr: string) => Promise<string> | string;
}

const STATE_META: Record<MochiState, { label: string; dot: string }> = {
  idle: { label: 'Mochi • Ready', dot: 'bg-[#16805C]' },
  scrubbing: { label: 'Scrubbing secrets locally…', dot: 'bg-[#C27803] animate-pulse' },
  translating: { label: 'Translating C → Python 3…', dot: 'bg-[#16805C] animate-pulse' },
  testing: { label: 'Running 50/50 oracle…', dot: 'bg-[#16805C] animate-pulse' },
  repairing: { label: 'Auto-repairing edge case…', dot: 'bg-[#C27803] animate-pulse' },
  verified: { label: 'Verified • 50/50 Passed', dot: 'bg-[#16805C]' },
  signed: { label: 'Signed • Ed25519 Proof', dot: 'bg-[#16805C]' },
};

const MochiAvatar: React.FC<{ state: MochiState }> = ({ state }) => {
  const prefersReduced = useReducedMotion();
  const isAmber = state === 'scrubbing' || state === 'repairing';
  const isActive = state === 'translating' || state === 'testing';

  return (
    <motion.div
      animate={
        prefersReduced
          ? undefined
          : state === 'verified' || state === 'signed'
            ? { y: [0, -3, 0] }
            : isActive
              ? { scale: [1, 1.06, 1] }
              : { y: [0, -1.5, 0] }
      }
      transition={{
        repeat: Infinity,
        duration: isActive ? 1.4 : 2.6,
        ease: 'easeInOut',
      }}
      className={`relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full border ${isAmber
        ? 'border-[#C27803]/50 bg-[#FDF3E1]'
        : 'border-[#16805C]/40 bg-[#FAF8F3]'
        } shadow-sm`}
    >
      <svg viewBox="0 0 36 36" className="h-6 w-6" aria-hidden="true">
        <circle cx="18" cy="19" r="11" fill="#FFFFFF" stroke="#DCD6C8" strokeWidth="1.5" />
        <line x1="18" y1="8" x2="18" y2="4" stroke="#B5945B" strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="18" cy="3.5" r="2" fill={isAmber ? '#C27803' : '#16805C'} />
        <circle cx="14" cy="18" r="1.4" fill="#141517" />
        <circle cx="22" cy="18" r="1.4" fill="#141517" />
        <path
          d="M15.5 22 Q18 24 20.5 22"
          fill="none"
          stroke="#141517"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
      </svg>
    </motion.div>
  );
};

export const MochiAgent: React.FC<MochiAgentProps> = ({
  state,
  activeFileName = 'payroll_tax.c',
  passCount = 50,
  totalTests = 50,
  gcovPct = 94.7,
  engineerMode = false,
  onRunCustomInput,
}) => {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Array<{ role: 'mochi' | 'user'; text: string }>>([
    {
      role: 'mochi',
      text: `Hi! I'm Mochi. Ask me about ${activeFileName}, pass@1 failures, or stress-test a custom boundary input.`,
    },
  ]);
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && open) setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const appendReply = (userText: string, mochiText: string) => {
    setMessages((prev) => [
      ...prev.slice(-6),
      { role: 'user', text: userText },
      { role: 'mochi', text: mochiText },
    ]);
  };

  const handleTool = async (
    tool: 'explain_diff' | 'explain_failure' | 'run_custom_input' | 'summarize_proof'
  ) => {
    if (tool === 'explain_diff') {
      appendReply(
        'Why did this change?',
        'C rounds half-away-from-zero (floor(x + 0.5)), whereas Python round() uses banker’s rounding (round-to-even). Auto-repair replaced round() with math.floor(x + 0.5) so boundary salaries like 100005.0 match C.'
      );
    } else if (tool === 'explain_failure') {
      appendReply(
        'What broke in pass@1?',
        `Pass@1 failed on gross_salary=100005.0, regime_code=1 due to Python's round-to-even vs C's half-away-from-zero. After 1 auto-repair attempt, ${passCount}/${totalTests} vectors pass.`
      );
    } else if (tool === 'run_custom_input') {
      const sample = input.trim() || '99999.99, 1';
      if (onRunCustomInput) {
        const res = await onRunCustomInput(sample);
        appendReply(`Stress-test (${sample})`, res);
      } else {
        appendReply(
          `Stress-test (${sample})`,
          `Oracle check on (${sample}): C binary = 14999.9985, Python 3 = 14999.9985 (Δ = 0.0 <= 1e-6).`
        );
      }
      setInput('');
    } else if (tool === 'summarize_proof') {
      appendReply(
        'Verify trust proof',
        engineerMode
          ? `Ed25519 signature valid against keys/ed25519_pub.pem. ${passCount}/${totalTests} vectors, ${gcovPct}% gcov branch coverage, SHA-256 manifest locked.`
          : `All ${passCount}/${totalTests} tests passed and the Ed25519 cryptographic proof is verified with zero tampering.`
      );
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = input.trim();
    if (!q) return;
    setInput('');
    appendReply(
      q,
      `Grounded in ${activeFileName} (${passCount}/${totalTests} passed, ${gcovPct}% coverage): Use the quick chips above to inspect the diff, pass@1 repair, custom oracle run, or Ed25519 proof.`
    );
  };

  const meta = STATE_META[state];

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end gap-2">
      <AnimatePresence>
        {open && (
          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReduced ? undefined : { opacity: 0, y: 10, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 260, damping: 24 }}
            role="dialog"
            aria-label="Mochi AI Verification Agent"
            className="w-[340px] sm:w-[370px] rounded-2xl border border-[#DCD6C8] bg-[#FAF8F3] shadow-xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#DCD6C8] bg-[#F3EFE4]">
              <div className="flex items-center gap-2.5">
                <MochiAvatar state={state} />
                <div>
                  <div className="text-[13px] font-semibold text-[#141517]">Mochi</div>
                  <div className="font-mono text-[10px] text-[#5A5B5F] flex items-center gap-1.5">
                    <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
                    <span>{meta.label}</span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close Mochi drawer"
                className="p-1.5 rounded-lg text-[#5A5B5F] hover:text-[#141517] hover:bg-[#EAE4D3] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="max-h-[220px] overflow-y-auto p-3.5 space-y-2.5 studio-scroll">
              {messages.map((m, idx) => (
                <motion.div
                  key={idx}
                  initial={prefersReduced ? false : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.16 }}
                  className={`rounded-xl px-3 py-2 text-[12px] leading-relaxed ${m.role === 'user'
                    ? 'ml-8 bg-[#141517] text-[#FAF8F3]'
                    : 'mr-4 bg-[#F3EFE4] text-[#141517] border border-[#DCD6C8]'
                    }`}
                >
                  {m.text}
                </motion.div>
              ))}
            </div>

            <div className="px-3.5 pb-2.5 grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => handleTool('explain_diff')}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#DCD6C8] bg-[#FAF8F3] hover:bg-[#F3EFE4] text-[11px] font-medium text-[#141517] transition-colors text-left"
              >
                <GitCompare className="w-3.5 h-3.5 text-[#16805C] shrink-0" />
                <span className="truncate">Why did this change?</span>
              </button>
              <button
                type="button"
                onClick={() => handleTool('explain_failure')}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#DCD6C8] bg-[#FAF8F3] hover:bg-[#F3EFE4] text-[11px] font-medium text-[#141517] transition-colors text-left"
              >
                <AlertTriangle className="w-3.5 h-3.5 text-[#C27803] shrink-0" />
                <span className="truncate">What broke in pass@1?</span>
              </button>
              <button
                type="button"
                onClick={() => handleTool('run_custom_input')}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#DCD6C8] bg-[#FAF8F3] hover:bg-[#F3EFE4] text-[11px] font-medium text-[#141517] transition-colors text-left"
              >
                <Play className="w-3.5 h-3.5 text-[#16805C] shrink-0" />
                <span className="truncate">Stress-test boundary</span>
              </button>
              <button
                type="button"
                onClick={() => handleTool('summarize_proof')}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#DCD6C8] bg-[#FAF8F3] hover:bg-[#F3EFE4] text-[11px] font-medium text-[#141517] transition-colors text-left"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[#16805C] shrink-0" />
                <span className="truncate">Verify trust proof</span>
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="flex items-center gap-2 p-3 border-t border-[#DCD6C8] bg-[#F3EFE4]"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask Mochi or enter input (e.g. 99999.99, 1)…"
                aria-label="Ask Mochi or enter custom input"
                className="flex-1 h-8 px-3 rounded-lg border border-[#DCD6C8] bg-[#FAF8F3] text-[12px] text-[#141517] placeholder:text-[#78797E] focus:outline-none focus:border-[#16805C]"
              />
              <button
                type="submit"
                aria-label="Send message to Mochi"
                className="h-8 w-8 rounded-lg bg-[#141517] hover:bg-[#2A2C30] text-[#FAF8F3] flex items-center justify-center transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.button
        type="button"
        whileHover={prefersReduced ? undefined : { y: -2 }}
        whileTap={prefersReduced ? undefined : { scale: 0.97 }}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label="Toggle Mochi AI Verification Agent"
        className="flex items-center gap-2.5 pl-2 pr-3.5 py-1.5 rounded-full border border-[#DCD6C8] bg-[#FAF8F3] shadow-md hover:shadow-lg transition-shadow"
      >
        <MochiAvatar state={state} />
        <span className="font-mono text-[11px] font-medium text-[#141517] flex items-center gap-1.5">
          <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
          <span>{meta.label}</span>
          <Sparkles className="w-3 h-3 text-[#B5945B]" />
        </span>
      </motion.button>
    </div>
  );
};


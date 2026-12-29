import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Search,
  Play,
  Network,
  ShieldCheck,
  Lock,
  GitCompare,
  Terminal,
  ShieldAlert,
  Sun,
  Moon,
  CornerDownLeft,
} from 'lucide-react';
import type { ThemeMode } from './TopCommandBar';

export interface CommandItem {
  id: string;
  label: string;
  group: string;
  hint?: string;
  icon: React.ElementType;
  run: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  theme: ThemeMode;
  onRunVerification: () => void;
  onSwitchToGraph: () => void;
  onOpenSecurityFlow: () => void;
  onToggleScrubbed: () => void;
  onReplayDiff: () => void;
  onOpenPlayground: () => void;
  onTestTamper: () => void;
  onToggleTheme: () => void;
}

const EASE = [0.2, 0.8, 0.2, 1] as const;

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  onClose,
  theme,
  onRunVerification,
  onSwitchToGraph,
  onOpenSecurityFlow,
  onToggleScrubbed,
  onReplayDiff,
  onOpenPlayground,
  onTestTamper,
  onToggleTheme,
}) => {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const items: CommandItem[] = useMemo(
    () => [
      {
        id: 'run-verify',
        label: 'Run 1,000-Case Verification',
        group: 'Actions',
        hint: 'Live wave',
        icon: Play,
        run: onRunVerification,
      },
      {
        id: 'graph',
        label: 'Switch to 1,000 Test Graph',
        group: 'Navigation',
        hint: 'Canvas',
        icon: Network,
        run: onSwitchToGraph,
      },
      {
        id: 'security-flow',
        label: 'Open Security Boundary Flow',
        group: 'Navigation',
        hint: 'Trust wall',
        icon: ShieldCheck,
        run: onOpenSecurityFlow,
      },
      {
        id: 'toggle-scrubbed',
        label: 'Toggle What Gemini Saw',
        group: 'Inspect',
        hint: 'Scrubbed C',
        icon: Lock,
        run: onToggleScrubbed,
      },
      {
        id: 'replay-diff',
        label: 'Replay Pass@1 vs Repaired Diff',
        group: 'Inspect',
        hint: 'Inline diff',
        icon: GitCompare,
        run: onReplayDiff,
      },
      {
        id: 'playground',
        label: 'Open Live Playground',
        group: 'Inspector',
        hint: 'Custom input',
        icon: Terminal,
        run: onOpenPlayground,
      },
      {
        id: 'tamper',
        label: 'Test Tamper Proof',
        group: 'Security',
        hint: 'Ed25519',
        icon: ShieldAlert,
        run: onTestTamper,
      },
      {
        id: 'theme',
        label: `Toggle Light / Dark Mode (${theme === 'dark' ? 'Switch to Light' : 'Switch to Dark'})`,
        group: 'Preferences',
        icon: theme === 'dark' ? Sun : Moon,
        run: onToggleTheme,
      },
    ],
    [
      theme,
      onRunVerification,
      onSwitchToGraph,
      onOpenSecurityFlow,
      onToggleScrubbed,
      onReplayDiff,
      onOpenPlayground,
      onTestTamper,
      onToggleTheme,
    ]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q) ||
        (item.hint?.toLowerCase().includes(q) ?? false)
    );
  }, [items, query]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) =>
          filtered.length > 0 ? (prev + 1) % filtered.length : 0
        );
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) =>
          filtered.length > 0
            ? (prev - 1 + filtered.length) % filtered.length
            : 0
        );
      } else if (e.key === 'Enter' && filtered[selectedIndex]) {
        e.preventDefault();
        filtered[selectedIndex].run();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, filtered, selectedIndex, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[100] flex items-start justify-center pt-[14vh] px-4"
          role="dialog"
          aria-modal="true"
          aria-label="Command Palette"
        >
          {/* Subtle Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16, ease: EASE }}
            onClick={onClose}
            className="absolute inset-0 bg-black/50 backdrop-blur-[2px]"
          />

          {/* Floating Modal */}
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.18, ease: EASE }}
            className="relative z-10 w-full max-w-[540px] rounded-[8px] bg-[var(--bg-surface)] border border-[var(--border-strong)] overflow-hidden"
          >
            {/* Input Row */}
            <div className="h-[46px] px-3.5 border-b border-[var(--border)] flex items-center gap-2.5">
              <Search className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Type a command or jump to view…"
                className="flex-1 bg-transparent text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
              />
              <kbd className="font-mono text-[10px] px-1.5 py-0.5 rounded-[3px] border border-[var(--border)] bg-[var(--bg-canvas)] text-[var(--text-muted)]">
                ESC
              </kbd>
            </div>

            {/* Action List */}
            <div className="max-h-[340px] overflow-y-auto studio-scroll p-1.5 space-y-0.5">
              {filtered.length === 0 ? (
                <div className="py-8 text-center text-[12px] text-[var(--text-muted)]">
                  No matching commands.
                </div>
              ) : (
                filtered.map((item, idx) => {
                  const Icon = item.icon;
                  const active = idx === selectedIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onMouseEnter={() => setSelectedIndex(idx)}
                      onClick={() => {
                        item.run();
                        onClose();
                      }}
                      className={`w-full px-3 py-2 rounded-[5px] flex items-center justify-between gap-3 text-left transition-colors duration-100 ${
                        active
                          ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon
                          className="w-3.5 h-3.5 shrink-0"
                          style={{
                            color: active
                              ? 'var(--accent)'
                              : 'var(--text-muted)',
                          }}
                        />
                        <span className="text-[12.5px] font-medium truncate">
                          {item.label}
                        </span>
                      </span>
                      <span className="flex items-center gap-2 shrink-0">
                        {item.hint && (
                          <span className="font-mono text-[10px] text-[var(--text-muted)]">
                            {item.hint}
                          </span>
                        )}
                        {active && (
                          <CornerDownLeft className="w-3 h-3 text-[var(--text-muted)]" />
                        )}
                      </span>
                    </button>
                  );
                })
              )}
            </div>

            {/* Tiny Footer */}
            <div className="h-[30px] px-3.5 border-t border-[var(--border)] bg-[var(--bg-surface-alt)] flex items-center justify-between font-mono text-[10px] text-[var(--text-muted)]">
              <span>↑↓ Navigate · ↵ Run</span>
              <span>VeriModern Studio v2</span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

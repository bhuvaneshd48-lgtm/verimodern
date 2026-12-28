import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { listGitHubRepoFiles, type GitHubRepoFile } from '../lib/api';
import {
  Play,
  Upload,
  Loader2,
  ChevronDown,
  Check,
  FileCode2,
  Sun,
  Moon,
  Github,
  Sparkles,
  X,
} from 'lucide-react';

export type AppView = 'home' | 'workspace';
export type ThemeMode = 'dark' | 'light';

interface TopCommandBarProps {
  view: AppView;
  onChangeView: (view: AppView) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  moduleNames: string[];
  activeModule: string;
  onSelectModule: (name: string) => void;
  onUploadFile: (file: File) => void;
  onImportGitHub: (url: string) => Promise<void>;
  onRunVerification: () => void;
  isRunning: boolean;
  engineerMode: boolean;
  onToggleEngineerMode: () => void;
  geminiEnabled: boolean;
  onToggleGemini: () => void;
}

export const TopCommandBar: React.FC<TopCommandBarProps> = ({
  view,
  onChangeView,
  theme,
  onToggleTheme,
  moduleNames,
  activeModule,
  onSelectModule,
  onUploadFile,
  onImportGitHub,
  onRunVerification,
  isRunning,
  engineerMode,
  onToggleEngineerMode,
  geminiEnabled,
  onToggleGemini,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const [examplesOpen, setExamplesOpen] = useState(false);
  const [githubModalOpen, setGithubModalOpen] = useState(false);
  const [githubUrl, setGithubUrl] = useState('');
  const [githubFiles, setGithubFiles] = useState<GitHubRepoFile[]>([]);
  const [githubImporting, setGithubImporting] = useState(false);
  const [githubError, setGithubError] = useState<string | null>(null);

  const handleGitHubSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = githubUrl.trim();
    if (!trimmed) {
      setGithubError('Please paste a GitHub repository or .c file URL.');
      return;
    }
    setGithubError(null);
    setGithubImporting(true);
    try {
      const files = await listGitHubRepoFiles(trimmed);
      if (files.length === 1) {
        await onImportGitHub(files[0].download_url);
        setGithubModalOpen(false);
        setGithubUrl('');
        setGithubFiles([]);
      } else {
        setGithubFiles(files);
      }
    } catch (err) {
      setGithubError(
        err instanceof Error ? err.message : 'Failed to list files from GitHub.'
      );
    } finally {
      setGithubImporting(false);
    }
  };

  const handlePickGitHubFile = async (file: GitHubRepoFile) => {
    setGithubError(null);
    setGithubImporting(true);
    try {
      await onImportGitHub(file.download_url);
      setGithubModalOpen(false);
      setGithubUrl('');
      setGithubFiles([]);
    } catch (err) {
      setGithubError(
        err instanceof Error ? err.message : 'Failed to import selected file.'
      );
    } finally {
      setGithubImporting(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onUploadFile(file);
    }
    e.target.value = '';
  };

  useEffect(() => {
    if (!examplesOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setExamplesOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setExamplesOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [examplesOpen]);

  useEffect(() => {
    if (view !== 'workspace') {
      setExamplesOpen(false);
    }
  }, [view]);

  return (
    <header className="h-[48px] shrink-0 bg-[var(--bg-surface)] border-b border-[var(--border)] px-4 flex items-center justify-between gap-4 select-none transition-colors duration-200">
      {/* Left: Brand + Segmented View Switcher */}
      <div className="flex items-center gap-4 shrink-0">
        <button
          type="button"
          onClick={() => onChangeView('home')}
          className="flex items-center gap-2.5 shrink-0 focus:outline-none"
          title="VeriModern Home"
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <path
              d="M12 2.5L4 6V12.2C4 16.9 7.4 20.6 12 22C16.6 20.6 20 16.9 20 12.2V6L12 2.5Z"
              stroke="var(--text-primary)"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <path
              d="M9.75 9.25L7.5 11.75L9.75 14.25"
              stroke="var(--accent)"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M14.25 9.25L16.5 11.75L14.25 14.25"
              stroke="var(--accent)"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span className="text-[13px] font-semibold tracking-tight text-[var(--text-primary)]">
            VeriModern
          </span>
          <span className="font-mono tabular-nums text-[10px] leading-none px-1.5 py-0.5 border border-[var(--border)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] rounded-[3px]">
            v2.0
          </span>
        </button>

        {/* Home | Workspace Segmented Switcher */}
        <div
          role="tablist"
          aria-label="Primary View"
          className="flex items-center bg-[var(--bg-canvas)] border border-[var(--border)] rounded-[5px] p-0.5"
        >
          {(['home', 'workspace'] as const).map((item) => {
            const active = view === item;
            return (
              <button
                key={item}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => onChangeView(item)}
                className={`px-2.5 h-[24px] rounded-[4px] text-[11.5px] font-medium capitalize transition-colors duration-200 ${
                  active
                    ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-strong)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                }`}
              >
                {item}
              </button>
            );
          })}
        </div>
      </div>

      {/* Center: Upload .c + Examples Dropdown (Workspace only) */}
      {view === 'workspace' ? (
        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".c,.h"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 h-[30px] px-3 text-[12px] font-medium text-[var(--btn-primary-text)] bg-[var(--btn-primary-bg)] hover:bg-[var(--btn-primary-hover)] rounded-[4px] transition-colors duration-200 whitespace-nowrap"
            title="Upload a legacy C source file"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Upload .c</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setGithubError(null);
              setGithubModalOpen(true);
            }}
            className="flex items-center gap-1.5 h-[30px] px-3 text-[12px] font-medium text-[var(--text-primary)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-elevated)] border border-[var(--border)] rounded-[4px] transition-colors duration-200 whitespace-nowrap"
            title="Import a .c file directly from GitHub"
          >
            <Github className="w-3.5 h-3.5" />
            <span>Import GitHub</span>
          </button>

          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setExamplesOpen((prev) => !prev)}
              aria-expanded={examplesOpen}
              aria-haspopup="menu"
              className="flex items-center gap-1.5 h-[30px] px-3 text-[12px] font-medium text-[var(--text-primary)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-elevated)] border border-[var(--border)] rounded-[4px] transition-colors duration-200 whitespace-nowrap"
            >
              <span>Examples</span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-[var(--text-secondary)] transition-transform duration-200 ${
                  examplesOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {examplesOpen && (
              <div
                role="menu"
                className="absolute left-0 top-[36px] z-50 w-[230px] bg-[var(--bg-surface)] border border-[var(--border)] rounded-[5px] p-1"
              >
                <div className="px-2 py-1 text-[9.5px] font-semibold tracking-[0.08em] uppercase text-[var(--text-muted)]">
                  Sample Modules
                </div>
                {moduleNames.map((name) => {
                  const selected = name === activeModule;
                  return (
                    <button
                      key={name}
                      role="menuitem"
                      type="button"
                      onClick={() => {
                        onSelectModule(name);
                        setExamplesOpen(false);
                      }}
                      className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-[4px] font-mono text-[11.5px] text-left transition-colors duration-150 ${
                        selected
                          ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0 truncate">
                        <FileCode2 className="w-3.5 h-3.5 shrink-0 text-[var(--text-muted)]" />
                        <span className="truncate">{name}</span>
                      </span>
                      {selected && (
                        <Check className="w-3.5 h-3.5 shrink-0 text-[var(--accent)]" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div />
      )}

      {/* Right: Workspace Controls + Theme Toggle */}
      <div className="flex items-center gap-3 shrink-0">
        {view === 'workspace' && (
          <>
            <button
              type="button"
              onClick={onRunVerification}
              disabled={isRunning}
              className="flex items-center gap-1.5 h-[30px] px-3 rounded-[4px] bg-[var(--accent-soft)] text-[var(--accent)] hover:bg-[var(--accent-soft-hover)] border border-[var(--accent-border)] disabled:opacity-50 disabled:cursor-not-allowed text-[12px] font-medium transition-colors duration-200 whitespace-nowrap"
            >
              {isRunning ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Play className="w-3 h-3 fill-current" />
              )}
              <span>{isRunning ? 'Verifying…' : 'Run Verification'}</span>
            </button>

            <div className="h-4 w-px bg-[var(--border)]" />

            <button
              type="button"
              role="switch"
              aria-checked={engineerMode}
              onClick={onToggleEngineerMode}
              className="flex items-center gap-2 text-[11.5px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors duration-200 whitespace-nowrap"
            >
              <span>Engineer Mode</span>
              <span
                className={`relative inline-flex h-[18px] w-[32px] items-center rounded-full border transition-colors duration-200 ${
                  engineerMode
                    ? 'bg-[var(--accent-soft)] border-[var(--accent-border)]'
                    : 'bg-[var(--bg-canvas)] border-[var(--border)]'
                }`}
              >
                <span
                  className={`inline-block h-[12px] w-[12px] rounded-full transition-transform duration-200 ${
                    engineerMode
                      ? 'translate-x-[16px] bg-[var(--accent)]'
                      : 'translate-x-[2px] bg-[var(--text-secondary)]'
                  }`}
                />
              </span>
            </button>

            <div className="h-4 w-px bg-[var(--border)]" />
          </>
        )}

        {/* Gemini API ON/OFF Token-Saver Toggle */}
        <button
          type="button"
          role="switch"
          aria-checked={geminiEnabled}
          onClick={onToggleGemini}
          title={
            geminiEnabled
              ? 'Gemini API is ON (live LLM calls enabled). Click to pause and save tokens.'
              : 'Gemini API is OFF (token-saver mode: uses local deterministic fallback).'
          }
          className={`flex items-center gap-1.5 h-[30px] px-2.5 rounded-[4px] border text-[11px] font-mono font-medium transition-colors duration-200 whitespace-nowrap ${
            geminiEnabled
              ? 'bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent-border)] hover:bg-[var(--accent-soft-hover)]'
              : 'bg-[var(--amber-soft)] text-[var(--amber)] border-[var(--amber-border)]'
          }`}
        >
          <Sparkles className="w-3 h-3" />
          <span>{geminiEnabled ? 'Gemini: ON' : 'Gemini: OFF'}</span>
        </button>

        {/* Sun/Moon Theme Toggle */}
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          className="w-[30px] h-[30px] rounded-[4px] border border-[var(--border)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center transition-colors duration-200"
        >
          {theme === 'dark' ? (
            <Sun className="w-3.5 h-3.5" />
          ) : (
            <Moon className="w-3.5 h-3.5" />
          )}
        </button>
      </div>

      {/* GitHub File Import Modal */}
      <AnimatePresence>
        {githubModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-[2px] p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Import C file from GitHub"
            onClick={() => !githubImporting && setGithubModalOpen(false)}
          >
            <motion.form
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 6 }}
              transition={{ type: 'spring', stiffness: 280, damping: 24 }}
              onSubmit={handleGitHubSubmit}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[460px] rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] shadow-xl overflow-hidden"
            >
            <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border)] bg-[var(--bg-surface-alt)]">
              <div className="flex items-center gap-2">
                <Github className="w-4 h-4 text-[var(--text-primary)]" />
                <span className="text-[13px] font-semibold text-[var(--text-primary)]">
                  Import .c File from GitHub
                </span>
              </div>
              <button
                type="button"
                onClick={() => setGithubModalOpen(false)}
                disabled={githubImporting}
                aria-label="Close GitHub import modal"
                className="p-1 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <p className="text-[12px] text-[var(--text-secondary)] leading-relaxed">
                Paste a GitHub file URL (blob or raw). VeriModern fetches it locally and
                runs the AST secret scrubber before any analysis.
              </p>
              <input
                type="url"
                required
                autoFocus
                value={githubUrl}
                onChange={(e) => {
                  setGithubUrl(e.target.value);
                  if (githubFiles.length > 0) setGithubFiles([]);
                }}
                placeholder="https://github.com/githubaditya07/c_legacy_code"
                className="w-full h-9 px-3 rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] text-[12px] font-mono text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
              />
              {githubFiles.length > 0 && (
                <div className="space-y-1.5">
                  <div className="font-mono text-[10.5px] uppercase tracking-wider text-[var(--text-muted)]">
                    Select a C file to inspect & convert ({githubFiles.length} found)
                  </div>
                  <div className="max-h-[180px] overflow-y-auto rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] divide-y divide-[var(--border)]">
                    {githubFiles.map((file) => (
                      <button
                        key={file.download_url}
                        type="button"
                        disabled={githubImporting}
                        onClick={() => handlePickGitHubFile(file)}
                        className="w-full flex items-center justify-between px-3 py-2 text-left hover:bg-[var(--bg-elevated)] transition-colors disabled:opacity-50"
                      >
                        <span className="flex items-center gap-2 font-mono text-[12px] text-[var(--text-primary)]">
                          <FileCode2 className="w-3.5 h-3.5 text-[var(--accent)]" />
                          <span>{file.name}</span>
                        </span>
                        <span className="font-mono text-[10.5px] text-[var(--accent)]">
                          Import & Convert →
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {githubError && (
                <div className="rounded-lg border border-[var(--crimson-border)] bg-[var(--crimson-soft)] px-3 py-2 text-[11.5px] text-[var(--crimson)]">
                  {githubError}
                </div>
              )}
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={githubImporting}
                  onClick={() => setGithubModalOpen(false)}
                  className="h-8 px-3 rounded-md border border-[var(--border)] bg-[var(--bg-canvas)] text-[12px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={githubImporting}
                  className="h-8 px-3.5 rounded-md bg-[var(--btn-primary-bg)] hover:bg-[var(--btn-primary-hover)] text-[var(--btn-primary-text)] text-[12px] font-medium inline-flex items-center gap-1.5 disabled:opacity-60"
                >
                  {githubImporting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{githubImporting ? 'Importing…' : 'Import & Verify'}</span>
                </button>
              </div>
            </div>
          </motion.form>
        </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};

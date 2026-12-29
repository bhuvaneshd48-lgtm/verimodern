import React, { useEffect, useRef, useState } from 'react';
import {
  Play,
  Upload,
  Loader2,
  ChevronDown,
  Check,
  FileCode2,
  Sun,
  Moon,
} from 'lucide-react';

export type AppView = 'home' | 'workspace';
export type ThemeMode = 'dark' | 'light';

interface TopCommandBarProps {
  view: AppView;
  onChangeView: (view: AppView) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onOpenCommandPalette: () => void;
  moduleNames: string[];
  activeModule: string;
  onSelectModule: (name: string) => void;
  onUploadFile: (file: File) => void;
  onRunVerification: () => void;
  isRunning: boolean;
  engineerMode: boolean;
  onToggleEngineerMode: () => void;
}

export const TopCommandBar: React.FC<TopCommandBarProps> = ({
  view,
  onChangeView,
  theme,
  onToggleTheme,
  onOpenCommandPalette,
  moduleNames,
  activeModule,
  onSelectModule,
  onUploadFile,
  onRunVerification,
  isRunning,
  engineerMode,
  onToggleEngineerMode,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const [examplesOpen, setExamplesOpen] = useState(false);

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

        <a
          href="http://localhost:5173"
          className="h-[26px] px-2.5 rounded-[4px] border border-[var(--border)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-elevated)] text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1 transition-colors duration-150 whitespace-nowrap"
          title="Return to VeriTwin Portal (localhost:5173)"
        >
          <span>VeriTwin ↗</span>
        </a>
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

        {/* Clickable Command Palette Pill */}
        <button
          type="button"
          onClick={onOpenCommandPalette}
          aria-label="Open Command Palette"
          title="Open Command Palette (Ctrl + K)"
          className="h-[30px] px-2.5 rounded-[4px] border border-[var(--border)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1.5 font-mono text-[10.5px] transition-colors duration-200 whitespace-nowrap"
        >
          <span>⌘K</span>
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
    </header>
  );
};

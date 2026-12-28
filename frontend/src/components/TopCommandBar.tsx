import React, { useEffect, useRef, useState } from 'react';
import { Play, Upload, Loader2, ChevronDown, Check, FileCode2 } from 'lucide-react';

interface TopCommandBarProps {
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

  return (
    <header className="h-[48px] shrink-0 bg-[#111114] border-b border-[#222228] px-4 flex items-center justify-between gap-4 select-none">
      {/* Left: Brand */}
      <div className="flex items-center gap-2.5 shrink-0">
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
            stroke="#FAFAFA"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path
            d="M9.75 9.25L7.5 11.75L9.75 14.25"
            stroke="#10B981"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M14.25 9.25L16.5 11.75L14.25 14.25"
            stroke="#10B981"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <span className="text-[13px] font-semibold tracking-tight text-[#FAFAFA]">
          VeriModern
        </span>
        <span className="font-mono tabular-nums text-[10px] leading-none px-1.5 py-0.5 border border-[#222228] bg-[#09090B] text-[#A1A1AA] rounded-[3px]">
          v2.0
        </span>
      </div>

      {/* Center: Upload .c + Examples Dropdown */}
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
          className="flex items-center gap-1.5 h-[30px] px-3 text-[12px] font-medium text-[#09090B] bg-[#FAFAFA] hover:bg-[#E4E4E7] rounded-[4px] transition-colors duration-150 whitespace-nowrap"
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
            className="flex items-center gap-1.5 h-[30px] px-3 text-[12px] font-medium text-[#D4D4D8] hover:text-[#FAFAFA] bg-[#09090B] hover:bg-[#18181B] border border-[#222228] rounded-[4px] transition-colors duration-150 whitespace-nowrap"
          >
            <span>Examples</span>
            <ChevronDown
              className={`w-3.5 h-3.5 text-[#A1A1AA] transition-transform duration-150 ${
                examplesOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {examplesOpen && (
            <div
              role="menu"
              className="absolute left-0 top-[36px] z-50 w-[230px] bg-[#111114] border border-[#222228] rounded-[4px] p-1"
            >
              <div className="px-2 py-1 text-[9.5px] font-semibold tracking-[0.08em] uppercase text-[#71717A]">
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
                    className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-[3px] font-mono text-[11.5px] text-left transition-colors duration-150 ${
                      selected
                        ? 'bg-[#18181B] text-[#FAFAFA]'
                        : 'text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#18181B]/70'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0 truncate">
                      <FileCode2 className="w-3.5 h-3.5 shrink-0 text-[#71717A]" />
                      <span className="truncate">{name}</span>
                    </span>
                    {selected && (
                      <Check className="w-3.5 h-3.5 shrink-0 text-[#10B981]" />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Right: Run Verification + Engineer Mode Switch */}
      <div className="flex items-center gap-3 shrink-0">
        <button
          type="button"
          onClick={onRunVerification}
          disabled={isRunning}
          className="flex items-center gap-1.5 h-[30px] px-3 rounded-[4px] bg-[#10B981]/10 text-[#10B981] hover:bg-[#10B981]/20 border border-[#10B981]/35 disabled:opacity-50 disabled:cursor-not-allowed text-[12px] font-medium transition-colors duration-150 whitespace-nowrap"
        >
          {isRunning ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Play className="w-3 h-3 fill-current" />
          )}
          <span>{isRunning ? 'Verifying…' : 'Run Verification'}</span>
        </button>

        <div className="h-4 w-px bg-[#222228]" />

        <button
          type="button"
          role="switch"
          aria-checked={engineerMode}
          onClick={onToggleEngineerMode}
          className="flex items-center gap-2 text-[11.5px] font-medium text-[#A1A1AA] hover:text-[#FAFAFA] transition-colors duration-150 whitespace-nowrap"
        >
          <span>Engineer Mode</span>
          <span
            className={`relative inline-flex h-[18px] w-[32px] items-center rounded-full border transition-colors duration-150 ${
              engineerMode
                ? 'bg-[#10B981]/20 border-[#10B981]/60'
                : 'bg-[#09090B] border-[#222228]'
            }`}
          >
            <span
              className={`inline-block h-[12px] w-[12px] rounded-full transition-transform duration-150 ${
                engineerMode
                  ? 'translate-x-[16px] bg-[#10B981]'
                  : 'translate-x-[2px] bg-[#A1A1AA]'
              }`}
            />
          </span>
        </button>
      </div>
    </header>
  );
};

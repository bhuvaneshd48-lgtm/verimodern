import React, { useState } from 'react';
import {
  FileCode2,
  Lock,
  ChevronDown,
  ChevronRight,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import type { ScrubbedSecret, VerifiedModule } from '../types/verimodern';

interface ExecutiveTrustStripProps {
  module: VerifiedModule;
  scrubbedSecrets: ScrubbedSecret[];
}

export const ExecutiveTrustStrip: React.FC<ExecutiveTrustStripProps> = ({
  module,
  scrubbedSecrets,
}) => {
  const [secretsExpanded, setSecretsExpanded] = useState(false);

  const hasSecrets = scrubbedSecrets.length > 0;
  const isStub = module.status === 'MANUAL_STUB_REQUIRED';

  return (
    <div className="shrink-0 bg-[#111114] border-b border-[#222228]">
      <div className="h-[38px] px-4 flex items-center justify-between gap-4">
        {/* Left: Active File */}
        <div className="flex items-center gap-2 min-w-0">
          <FileCode2 className="w-3.5 h-3.5 text-[#71717A] shrink-0" />
          <span className="font-mono text-[12px] text-[#FAFAFA] font-medium truncate">
            {module.module}
          </span>
          {isStub && (
            <span className="inline-flex items-center gap-1 font-mono text-[9.5px] px-1.5 py-0.5 rounded-[3px] border border-[#F59E0B]/35 bg-[#F59E0B]/10 text-[#F59E0B] whitespace-nowrap">
              <AlertTriangle className="w-2.5 h-2.5" />
              Quarantined
            </span>
          )}
        </div>

        {/* Right: Single Secret Redaction Trust Indicator */}
        {hasSecrets ? (
          <button
            type="button"
            onClick={() => setSecretsExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#F59E0B] hover:text-[#FBBF24] transition-colors duration-150 shrink-0"
          >
            <Lock className="w-3 h-3 shrink-0" />
            <span>
              {scrubbedSecrets.length}{' '}
              {scrubbedSecrets.length === 1 ? 'secret' : 'secrets'} scrubbed
              locally before AI
            </span>
            {secretsExpanded ? (
              <ChevronDown className="w-3 h-3 opacity-80" />
            ) : (
              <ChevronRight className="w-3 h-3 opacity-80" />
            )}
          </button>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-[11px] text-[#71717A] shrink-0">
            <CheckCircle2 className="w-3 h-3 text-[#10B981]" />
            <span>No secrets detected</span>
          </span>
        )}
      </div>

      {/* Expandable Secret Mapping Details */}
      {hasSecrets && secretsExpanded && (
        <div className="px-4 pb-2.5 pt-2 border-t border-[#222228]/80 bg-[#0D0D10] space-y-1.5">
          <div className="text-[10.5px] text-[#A1A1AA]">
            Unmodified C compiled locally inside the isolated sandbox. Only redacted placeholders were sent to Gemini:
          </div>
          {scrubbedSecrets.map((s) => (
            <div
              key={`${s.identifier}-${s.line}`}
              className="flex items-center justify-between gap-4 font-mono text-[10.5px] bg-[#09090B] border border-[#222228] rounded-[4px] px-2.5 py-1.5"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-[#71717A] tabular-nums">L{s.line}</span>
                <span className="text-[#F59E0B]">{s.identifier}</span>
                <span className="text-[#71717A]">→</span>
                <span className="text-[#10B981]">{s.placeholder}</span>
              </div>
              <span className="text-[#71717A] text-[10px] truncate">
                {s.reason}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

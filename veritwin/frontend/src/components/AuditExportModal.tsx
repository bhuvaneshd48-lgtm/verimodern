import React from 'react';
import { Download, FileCheck2, X } from 'lucide-react';
import type { MetricsResponse, PluginConfig } from '../types';

interface AuditExportModalProps {
  open: boolean;
  onClose: () => void;
  metrics: MetricsResponse | null;
  plugins: PluginConfig;
}

export const AuditExportModal: React.FC<AuditExportModalProps> = ({
  open,
  onClose,
  metrics,
  plugins,
}) => {
  if (!open) return null;

  const timestamp = new Date().toISOString();
  const payload = {
    certificate_version: '1.0',
    platform: 'VeriTwin (ShopTwin Edition)',
    generated_at_utc: timestamp,
    parity_pct: metrics?.parity_pct ?? 0,
    mismatches: metrics?.mismatches ?? 0,
    intentional_deltas_approved: metrics?.approved_deltas ?? [],
    static_metrics: metrics?.static ?? null,
    active_plugins: plugins,
  };

  const downloadFile = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadJson = () => {
    downloadFile(JSON.stringify(payload, null, 2), 'veritwin-audit-certificate.json', 'application/json');
  };

  const handleDownloadMarkdown = () => {
    const md = [
      '# VeriTwin Audit Certificate (ShopTwin Edition)',
      `- **Generated:** ${timestamp}`,
      `- **Output Parity:** ${payload.parity_pct}%`,
      `- **Active Mismatches:** ${payload.mismatches}`,
      `- **Approved Intentional Deltas:** ${payload.intentional_deltas_approved.join(', ') || 'None'}`,
      `- **Legacy Max Complexity:** ${metrics?.static.legacy.max_cyclomatic_complexity ?? 'N/A'}`,
      `- **Modern Max Complexity:** ${metrics?.static.modern.max_cyclomatic_complexity ?? 'N/A'}`,
    ].join('\n');
    downloadFile(md, 'veritwin-audit-certificate.md', 'text/markdown');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/30 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[540px] bg-[#FFFFFF] border border-[#E4E4E0] rounded-md overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-[#E4E4E0] bg-[#F2F2EF] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileCheck2 className="w-4 h-4 text-[#047857]" />
            <span className="text-[13px] font-semibold text-[#111111]">
              VeriTwin Compliance Audit Certificate
            </span>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-[#E4E4E0]">
            <X className="w-4 h-4 text-[#52525B]" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-[12.5px]">
          <div className="grid grid-cols-2 gap-3 font-mono bg-[#F9F9F8] border border-[#E4E4E0] rounded p-3.5">
            <div>
              <div className="text-[10px] text-[#52525B] uppercase">Timestamp (UTC)</div>
              <div className="text-[11px] text-[#111111] truncate">{timestamp}</div>
            </div>
            <div>
              <div className="text-[10px] text-[#52525B] uppercase">Verified Parity</div>
              <div className="text-[12px] font-semibold text-[#047857]">{payload.parity_pct}%</div>
            </div>
            <div>
              <div className="text-[10px] text-[#52525B] uppercase">Active Mismatches</div>
              <div className="text-[12px] text-[#111111]">{payload.mismatches}</div>
            </div>
            <div>
              <div className="text-[10px] text-[#52525B] uppercase">Approved Deltas</div>
              <div className="text-[12px] text-[#111111]">{payload.intentional_deltas_approved.length}</div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={handleDownloadMarkdown}
              className="h-9 px-3.5 rounded-md border border-[#E4E4E0] bg-[#FFFFFF] hover:bg-[#F2F2EF] text-[12px] font-medium inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Markdown</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadJson}
              className="h-9 px-3.5 rounded-md bg-[#111111] hover:bg-[#27272A] text-[#FFFFFF] text-[12px] font-medium inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download JSON</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

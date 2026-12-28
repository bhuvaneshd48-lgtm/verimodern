import React from 'react';
import { CheckCircle2, Lock, Trash2 } from 'lucide-react';
import type { BusinessRule, RuleStatus } from '../types';

interface RuleGuardReviewProps {
  rules: BusinessRule[];
  onChangeStatus: (ruleId: string, status: RuleStatus) => void;
  onLockAndTranslate: () => Promise<void>;
  isTranslating: boolean;
}

export const RuleGuardReview: React.FC<RuleGuardReviewProps> = ({
  rules,
  onChangeStatus,
  onLockAndTranslate,
  isTranslating,
}) => {
  const reviewedCount = rules.filter((r) => r.status !== 'pending').length;

  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-6">
      <div className="max-w-[1220px] mx-auto space-y-5">
        {/* Top Summary Header */}
        <div className="bg-[#FFFFFF] border border-[#E4E4E0] rounded-md p-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="font-mono text-[11px] uppercase tracking-wider text-[#52525B]">
              Human-in-the-Loop Governance Gate
            </div>
            <h2 className="text-[18px] font-semibold tracking-[-0.02em] text-[#111111]">
              RuleGuard Review ({reviewedCount}/{rules.length} Rules Reviewed)
            </h2>
          </div>

          <button
            type="button"
            onClick={onLockAndTranslate}
            disabled={isTranslating}
            className="h-9 px-4 rounded-md bg-[#111111] hover:bg-[#27272A] text-[#FFFFFF] text-[12.5px] font-medium inline-flex items-center gap-2 transition-colors duration-150 disabled:opacity-60"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>{isTranslating ? 'Locking & Translating…' : 'Lock Contract & Run Translation'}</span>
          </button>
        </div>

        {/* Editorial Spreadsheet Table */}
        <div className="bg-[#FFFFFF] border border-[#E4E4E0] rounded-md overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E4E4E0] bg-[#F2F2EF] font-mono text-[10.5px] uppercase tracking-wider text-[#52525B]">
                <th className="py-3 px-4">Rule ID</th>
                <th className="py-3 px-4">Business Rule</th>
                <th className="py-3 px-4">Legacy Source</th>
                <th className="py-3 px-4">Confidence</th>
                <th className="py-3 px-4 text-right">Human Gate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E4E0] text-[13px]">
              {rules.map((rule) => (
                <tr key={rule.rule_id} className="hover:bg-[#F9F9F8] transition-colors duration-150">
                  <td className="py-3.5 px-4 align-top">
                    <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-[#F2F2EF] border border-[#E4E4E0] text-[#111111]">
                      {rule.rule_id}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 align-top max-w-[440px]">
                    <div className="font-semibold text-[#111111]">{rule.name}</div>
                    <p className="text-[12px] text-[#52525B] mt-0.5">{rule.plain_english}</p>
                    <div className="font-mono text-[11px] text-[#9CA3AF] mt-1">
                      IF {rule.condition} → {rule.action}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 align-top">
                    <span className="font-mono text-[11px] px-2 py-0.5 rounded border border-[#E4E4E0] bg-[#F9F9F8] text-[#1D4ED8]">
                      calculate_checkout.py : L{rule.legacy_start_line}-{rule.legacy_end_line}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 align-top">
                    <div className="flex items-center gap-2">
                      <div className="w-16 h-1.5 rounded bg-[#E4E4E0] overflow-hidden">
                        <div
                          className="h-full bg-[#111111]"
                          style={{ width: `${Math.round(rule.confidence_score * 100)}%` }}
                        />
                      </div>
                      <span className="font-mono text-[11px] tabular-nums text-[#52525B]">
                        {Math.round(rule.confidence_score * 100)}%
                      </span>
                    </div>
                  </td>
                  <td className="py-3.5 px-4 align-top text-right">
                    <div className="inline-flex rounded-md border border-[#E4E4E0] overflow-hidden bg-[#F9F9F8]">
                      <button
                        type="button"
                        onClick={() => onChangeStatus(rule.rule_id, 'approved')}
                        className={`px-2.5 py-1 text-[11.5px] font-medium inline-flex items-center gap-1 ${
                          rule.status === 'approved'
                            ? 'bg-[#ECFDF5] text-[#047857]'
                            : 'text-[#52525B] hover:bg-[#FFFFFF]'
                        }`}
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => onChangeStatus(rule.rule_id, 'dead_code')}
                        className={`px-2.5 py-1 text-[11.5px] font-medium border-l border-[#E4E4E0] inline-flex items-center gap-1 ${
                          rule.status === 'dead_code'
                            ? 'bg-[#F8FAFC] text-[#475569]'
                            : 'text-[#52525B] hover:bg-[#FFFFFF]'
                        }`}
                      >
                        <Trash2 className="w-3 h-3" />
                        Dead Code
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

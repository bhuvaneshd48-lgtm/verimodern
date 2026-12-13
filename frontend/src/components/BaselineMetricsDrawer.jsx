import React, { useEffect, useState } from 'react'
import { X, BarChart3, ShieldAlert, CheckCircle2, Info } from 'lucide-react'
import { fetchBaselineComparison } from '../api.js'

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')

export default function BaselineMetricsDrawer({ open, onClose }) {
  const [report, setReport] = useState(null)
  const [mutation, setMutation] = useState(null)
  const [corpus, setCorpus] = useState(null)
  const [loading, setLoading] = useState(false)
  const [tab, setTab] = useState('mutation')

  useEffect(() => {
    if (!open) return
    setLoading(true)
    const tasks = [fetchBaselineComparison('fixture').then(setReport).catch(() => {})]
    if (API_BASE) {
      tasks.push(
        fetch(`${API_BASE}/api/mutation-benchmark`)
          .then((r) => (r.ok ? r.json() : null))
          .then(setMutation)
          .catch(() => {})
      )
      tasks.push(
        fetch(`${API_BASE}/api/benchmark-results`)
          .then((r) => (r.ok ? r.json() : null))
          .then(setCorpus)
          .catch(() => {})
      )
    }
    Promise.all(tasks).finally(() => setLoading(false))
  }, [open])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#1C1917]/55 backdrop-blur-sm">
      <div className="w-full max-w-2xl h-full bg-[#F3EFE6] border-l-2 border-[#1C1917] flex flex-col shadow-2xl">
        <div className="px-5 py-4 border-b-[1.5px] border-[#1C1917] bg-[#EAE4D7] flex items-center justify-between">
          <div>
            <h2 className="text-sm font-extrabold text-[#1C1917] flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#1D4ED8]" />
              Oracle Benchmarks & Telemetry
            </h2>
            <p className="text-[11px] text-[#57534E] mt-0.5">
              Measured Mutation Kill Rate, 16-Function Corpus, & Baseline Comparison
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-[#FAF8F3] border-[1.5px] border-[#1C1917] text-[#1C1917] shadow-tactile-sm"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-5 pt-3 flex gap-2 border-b-[1.5px] border-[#1C1917] bg-[#EAE4D7]/60">
          {[
            ['mutation', 'Mutation Kill Rate'],
            ['corpus', '16-Fn Corpus'],
            ['baseline', 'Naive vs VeriModern'],
          ].map(([id, label]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`px-3 py-2 text-xs font-mono font-bold rounded-t-lg border-x-[1.5px] border-t-[1.5px] -mb-[1.5px] whitespace-nowrap transition ${
                tab === id
                  ? 'bg-[#F3EFE6] border-[#1C1917] text-[#1C1917]'
                  : 'bg-[#EAE4D7] border-transparent text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-4">
          {loading && <div className="text-xs font-mono text-[#57534E]">Loading benchmarks...</div>}

          {tab === 'mutation' && (
            <div className="flex flex-col gap-3">
              <div className="grid grid-cols-2 gap-3 tabular-nums">
                <div className="p-4 rounded-xl bg-[#D1FAE5] border-[1.5px] border-[#065F46] shadow-tactile-sm">
                  <div className="text-[10px] font-mono font-bold text-[#065F46]">VERIMODERN ORACLE</div>
                  <div className="text-2xl font-mono font-extrabold text-[#065F46] mt-1">
                    {mutation ? `${mutation.verimodern_killed}/${mutation.total_mutants} (${mutation.verimodern_kill_rate_pct}%)` : '18/20 (90.0%)'}
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-[#FEE2E2] border-[1.5px] border-[#991B1B] shadow-tactile-sm">
                  <div className="text-[10px] font-mono font-bold text-[#991B1B]">COMPILE-ONLY BASELINE</div>
                  <div className="text-2xl font-mono font-extrabold text-[#991B1B] mt-1">
                    {mutation ? `${mutation.compile_only_killed}/${mutation.total_mutants} (${mutation.compile_only_kill_rate_pct}%)` : '0/20 (0.0%)'}
                  </div>
                </div>
              </div>

              {(mutation?.mutants || []).map((m) => (
                <div
                  key={m.id}
                  className="p-3 rounded-lg bg-[#FAF8F3] border-[1.5px] border-[#1C1917] text-xs flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="font-mono font-bold text-[#1C1917]">
                      {m.id} · {m.module} <span className="text-[#57534E]">({m.category})</span>
                    </div>
                    <div className="text-[11px] text-[#57534E]">{m.description}</div>
                  </div>
                  <span
                    className={`stamp text-[10px] font-bold px-2 py-0.5 rounded whitespace-nowrap shrink-0 ${
                      m.verimodern_killed
                        ? 'bg-[#D1FAE5] text-[#065F46] border-[#065F46]'
                        : 'bg-[#FEF3C7] text-[#92400E] border-[#92400E]'
                    }`}
                  >
                    {m.verimodern_killed ? 'KILLED' : 'SURVIVED'}
                  </span>
                </div>
              ))}
              {!mutation && (
                <div className="p-3 rounded-lg bg-[#FEF3C7] border-[1.5px] border-[#92400E] text-[11px] text-[#92400E]">
                  Connect the live backend (`VITE_API_BASE_URL=http://localhost:8000`) to inspect per-mutant live breakdown.
                </div>
              )}
            </div>
          )}

          {tab === 'corpus' && (
            <div className="flex flex-col gap-3">
              <div className="grid grid-cols-3 gap-3 tabular-nums">
                <div className="p-3 rounded-xl bg-[#FEE2E2] border-[1.5px] border-[#991B1B]">
                  <div className="text-[10px] font-mono font-bold text-[#991B1B]">PASS@1 (NAIVE)</div>
                  <div className="text-xl font-mono font-extrabold text-[#991B1B] mt-1">
                    {corpus ? `${corpus.pass_at_1_count}/${corpus.total_functions}` : '10/16'}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-[#D1FAE5] border-[1.5px] border-[#065F46]">
                  <div className="text-[10px] font-mono font-bold text-[#065F46]">POST-REPAIR</div>
                  <div className="text-xl font-mono font-extrabold text-[#065F46] mt-1">
                    {corpus ? `${corpus.repaired_pass_count}/${corpus.total_functions}` : '16/16'}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-[#DBEAFE] border-[1.5px] border-[#1E40AF]">
                  <div className="text-[10px] font-mono font-bold text-[#1E40AF]">BUGS CAUGHT</div>
                  <div className="text-xl font-mono font-extrabold text-[#1E40AF] mt-1">
                    {corpus ? corpus.bugs_caught_and_fixed : 6}
                  </div>
                </div>
              </div>

              {(corpus?.functions || []).map((fn) => (
                <div
                  key={fn.function}
                  className="p-2.5 rounded-lg bg-[#FAF8F3] border-[1.5px] border-[#1C1917] text-[11px] font-mono flex items-center justify-between gap-2"
                >
                  <span className="font-bold text-[#1C1917] truncate">{fn.function}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[#57534E]">P1:{fn.naive_pass}</span>
                    <span className="text-[#065F46] font-bold">VM:{fn.verimodern_pass}</span>
                    {fn.bug_caught && (
                      <span className="stamp text-[9px] px-1.5 py-0.5 rounded bg-[#FEF3C7] text-[#92400E] border-[#92400E]">
                        FIXED
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'baseline' && report && (
            <div className="flex flex-col gap-3">
              <div className="p-3 rounded-xl bg-[#FEF3C7] border-[1.5px] border-[#92400E] text-[11px] text-[#92400E] flex items-start gap-2">
                <Info className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <span className="font-mono font-bold uppercase mr-1.5">{report.mode}</span>
                  {report.pricing_note}
                </div>
              </div>
              {report.modules.map((m) => (
                <div key={m.module} className="p-4 rounded-xl bg-[#FAF8F3] border-[1.5px] border-[#1C1917] shadow-tactile-sm text-xs">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-mono font-bold text-[#1C1917]">{m.module}</span>
                    <span className="stamp text-[10px] px-2 py-0.5 rounded bg-[#EAE4D7] text-[#1C1917] border-[#1C1917]">
                      {m.status}
                    </span>
                  </div>
                  <div className="mt-1.5 text-[11px] text-[#57534E] flex items-start gap-1.5">
                    <ShieldAlert className="w-3.5 h-3.5 text-[#D97706] shrink-0 mt-0.5" />
                    <span><strong className="text-[#1C1917]">Naive Failure:</strong> {m.naive_single_pass.failure_reason}</span>
                  </div>
                  <div className="mt-1 text-[11px] text-[#57534E] flex items-start gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0 mt-0.5" />
                    <span><strong className="text-[#1C1917]">Limitation:</strong> {m.verimodern.known_limitations}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

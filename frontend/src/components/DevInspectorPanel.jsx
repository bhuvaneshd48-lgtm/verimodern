import React, { useEffect, useState } from 'react'
import { ShieldAlert, Lock, Terminal, Cpu, KeyRound, Activity, AlertTriangle, Code2, BarChart3 } from 'lucide-react'
import { API_BASE, fetchBaselineComparison, fetchDiagnostics, isLiveBackendConfigured } from '../api.js'

const TABS = [
  ['ast', 'AST & Scrubber', Code2],
  ['oracle', 'Grade Original & Oracle', ShieldAlert],
  ['baseline', 'Baseline Comparison', BarChart3],
  ['crypto', 'Crypto Seal & Tamper', KeyRound],
]

export default function DevInspectorPanel({
  moduleData,
  verdicts,
  sealBroken,
  proofResult,
  deltaHistory,
  onTamperTest,
  onVerifyProof,
  onSimulate429,
  sim429Loading,
  sim429Result,
}) {
  const [tab, setTab] = useState('ast')
  const [diag, setDiag] = useState(null)
  const [baseline, setBaseline] = useState(null)

  useEffect(() => {
    fetchDiagnostics().then(setDiag).catch(() => {})
    fetchBaselineComparison('fixture').then(setBaseline).catch(() => {})
  }, [])

  const manifest = moduleData?.manifest
  const ubFindings = moduleData?.ub_findings || []
  const secrets = moduleData?.scrubbed_secrets || []
  const bounds = moduleData?.boundary_hints || []
  const ce = moduleData?.counterexample

  return (
    <div className="rounded-xl bg-white border border-zinc-200 overflow-hidden">
      {/* Top Diagnostics Strip */}
      <div className="px-4 py-2.5 bg-zinc-900 text-zinc-100 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <Cpu className="w-3.5 h-3.5 text-blue-400" />
            model: <strong>{diag?.model || 'gemini-3.5-flash-lite'}</strong>
          </span>
          <span className="hidden md:inline-flex items-center gap-1.5 text-zinc-400">
            <Terminal className="w-3.5 h-3.5" />
            --network=none --read-only --cap-drop=ALL --tmpfs /work
          </span>
          <span className="px-1.5 py-0.5 rounded bg-zinc-800 text-emerald-400">
            retry {moduleData?.repair_attempts ?? 0}/{diag?.max_repair_retries ?? 3}
          </span>
        </div>

        <button
          onClick={onSimulate429}
          disabled={sim429Loading}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-red-600 hover:bg-red-700 text-white text-[10px] font-bold whitespace-nowrap disabled:opacity-50"
        >
          <AlertTriangle className="w-3 h-3" />
          {sim429Loading ? 'Backing off...' : 'Simulate Gemini 429'}
        </button>
      </div>

      {sim429Result && (
        <div className="px-4 py-2 bg-red-50 border-b border-red-200 text-[11px] font-mono text-red-700 flex items-center justify-between gap-2">
          <span>
            <strong>HTTP {sim429Result.status || 429}:</strong> {sim429Result.message}
          </span>
          <span className="stamp px-1.5 py-0.5 rounded bg-white border-red-200 text-[9px] whitespace-nowrap">
            BOUNDED BACKOFF
          </span>
        </div>
      )}

      {/* 4 Honest Verdicts (Dev Mode Summary Strip) */}
      {verdicts && (
        <div className="px-4 py-2.5 bg-zinc-50 border-b border-zinc-200 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono tabular-nums">
          <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-white border border-zinc-200">
            <span className="text-zinc-500 font-bold">MATCH</span>
            <strong className="text-emerald-700">{verdicts.MATCH}</strong>
          </div>
          <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-white border border-zinc-200">
            <span className="text-zinc-500 font-bold">MISMATCH</span>
            <strong className="text-red-600">{verdicts.MISMATCH}</strong>
          </div>
          <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-white border border-zinc-200">
            <span className="text-zinc-500 font-bold">NO RELIABLE ANSWER</span>
            <strong className="text-amber-700">{verdicts.NO_RELIABLE_ANSWER}</strong>
          </div>
          <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-white border border-zinc-200">
            <span className="text-zinc-500 font-bold">NOT TESTED</span>
            <strong className="text-zinc-700">{verdicts.NOT_TESTED}</strong>
          </div>
        </div>
      )}

      {/* Inspector Tabs with Leading Icons */}
      <div className="px-3 pt-2 bg-zinc-50 border-b border-zinc-200 flex flex-wrap gap-1.5">
        {TABS.map(([id, label, Icon]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-t-lg text-[11px] font-mono font-bold border-x border-t -mb-[1px] whitespace-nowrap transition ${
              tab === id
                ? 'bg-white border-zinc-200 text-zinc-900'
                : 'bg-transparent border-transparent text-zinc-500 hover:text-zinc-900'
            }`}
          >
            <Icon className="w-3.5 h-3.5 text-blue-600" />
            {label}
          </button>
        ))}
      </div>

      {/* Tab Body */}
      <div className="p-4 text-xs">
        {tab === 'ast' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200">
              <div className="font-mono font-bold text-[11px] text-zinc-900 mb-1.5 flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-blue-600" />
                tree-sitter-c AST &amp; Business Thresholds
              </div>
              <div className="font-mono text-[11px] text-zinc-600 space-y-1">
                <div>Module: <strong className="text-zinc-900">{moduleData?.module}</strong></div>
                <div>Functions extracted: <strong className="text-zinc-900">{moduleData?.functions?.length ?? 0}</strong></div>
                <div>Boundary thresholds: <strong className="text-blue-600">{bounds.length ? bounds.join(', ') : 'auto-derived from AST'}</strong></div>
                <div>
                  Safety Gate:{' '}
                  <strong className={moduleData?.status === 'MANUAL_STUB_REQUIRED' ? 'text-zinc-700' : 'text-emerald-700'}>
                    {moduleData?.status === 'MANUAL_STUB_REQUIRED' ? 'MANUAL STUB REQUIRED (fopen/socket/EXEC SQL)' : 'CLEAN (scalar pure)'}
                  </strong>
                </div>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200">
              <div className="font-mono font-bold text-[11px] text-zinc-900 mb-1.5 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-amber-600" />
                Local Secret Scrubber Diff
              </div>
              {secrets.length ? (
                <ul className="space-y-1 font-mono text-[11px]">
                  {secrets.map((s) => (
                    <li key={s.identifier} className="bg-white border border-zinc-200 px-2 py-1 rounded text-zinc-800">
                      L{s.line}: {s.identifier} → <strong>{s.placeholder}</strong>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="text-[11px] text-zinc-500">No hardcoded secrets found in this file.</div>
              )}
            </div>
          </div>
        )}

        {tab === 'oracle' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 font-mono text-[11px]">
            <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200 space-y-1.5">
              <div className="font-bold text-zinc-900 flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5 text-blue-600" />
                Grade the Original (UBSan &amp; Compiler Matrix)
              </div>
              <div>Flags: <code>gcc -O0 -g -fsanitize=undefined --coverage</code></div>
              <div>-O0 vs -O2 / gcc vs clang: scalar parity checked (host WinLibs fallback active when Docker/clang absent)</div>
              <div>Valgrind: targeted on deduplicated boundaries &amp; failures (not available natively on Windows)</div>
              <div>gcov coverage: <strong className="text-emerald-700">{moduleData?.gcov_pct ?? 0}%</strong></div>
              {ubFindings.length > 0 ? (
                ubFindings.map((ub, i) => (
                  <div key={i} className="p-2 rounded bg-amber-50 border border-amber-200 text-amber-800">
                    <strong>NO RELIABLE ANSWER:</strong> {ub.message} (input {JSON.stringify(ub.input)})
                  </div>
                ))
              ) : (
                <div className="text-emerald-700">No UBSan findings flagged for current module.</div>
              )}
            </div>

            <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200 space-y-1.5">
              <div className="font-bold text-zinc-900">Hypothesis / Contract Fuzzing &amp; Shrunk Counterexample</div>
              <div>Total differential cases: <strong>{moduleData?.total_tests ?? 0}</strong></div>
              <div>Passed cases: <strong className="text-emerald-700">{moduleData?.pass_count ?? 0}</strong></div>
              {ce ? (
                <div className="p-2 rounded bg-red-50 border border-red-200 text-red-700">
                  <div>Shrunk input: <strong>{JSON.stringify(ce.inputs)}</strong></div>
                  <div>C: {ce.c_output} · Old Py: {ce.python_output_before_repair} · New Py: {ce.python_output_after_repair}</div>
                  <div className="mt-1">Patch: <code>{ce.after_code}</code></div>
                </div>
              ) : (
                <div className="text-zinc-500">No shrunk counterexample recorded.</div>
              )}
            </div>
          </div>
        )}

        {tab === 'baseline' && (
          <div className="space-y-3">
            {baseline && (
              <div className="overflow-x-auto border border-zinc-200 rounded-xl">
                <table className="w-full text-[11px] font-mono text-left">
                  <thead className="bg-zinc-50 border-b border-zinc-200 text-zinc-700">
                    <tr>
                      <th className="p-2">Module</th>
                      <th className="p-2">1-Shot Raw</th>
                      <th className="p-2">VeriModern</th>
                      <th className="p-2">Retries</th>
                      <th className="p-2">Latency</th>
                      <th className="p-2">Est. Cost</th>
                    </tr>
                  </thead>
                  <tbody>
                    {baseline.modules.map((m) => (
                      <tr key={m.module} className="border-b border-zinc-100 last:border-0">
                        <td className="p-2 font-bold text-zinc-900">{m.module}</td>
                        <td className="p-2 text-red-600">{m.naive_single_pass.pass_pct}%</td>
                        <td className="p-2 text-emerald-700 font-bold">{m.verimodern.post_repair_pass_pct}%</td>
                        <td className="p-2">{m.verimodern.retries}</td>
                        <td className="p-2">{m.verimodern.latency_ms} ms</td>
                        <td className="p-2">${m.verimodern.estimated_cost_usd}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {tab === 'crypto' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 font-mono text-[11px]">
            <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200 space-y-1.5">
              <div className="font-bold text-zinc-900 flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-blue-600" />
                SHA-256 &amp; Ed25519 Manifest
              </div>
              <div>Key ID: <strong>{manifest?.signature?.trusted_key_id || 'strawhats-round2-pinned-ed25519'}</strong></div>
              <div>Status: <strong className={sealBroken ? 'text-red-600' : 'text-emerald-700'}>{sealBroken ? 'SEAL BROKEN (UNVERIFIED EDIT)' : 'SEALED'}</strong></div>
              <div className="truncate text-zinc-500">C SHA-256: {manifest?.artifacts_sha256?.original_c_source || 'pending'}</div>
              <div className="truncate text-zinc-500">Py SHA-256: {manifest?.artifacts_sha256?.verified_python3 || 'pending'}</div>
              <div className="flex gap-2 pt-1">
                <button
                  onClick={onVerifyProof}
                  className="px-2.5 py-1 rounded-lg bg-white border border-zinc-200 hover:bg-zinc-100 text-zinc-900 font-bold"
                >
                  Verify Proof
                </button>
                <button
                  onClick={onTamperTest}
                  className="px-2.5 py-1 rounded-lg bg-red-50 border border-red-200 text-red-700 font-bold"
                >
                  1-Byte Tamper
                </button>
              </div>
              {proofResult && (
                <div className={`p-1.5 rounded border ${proofResult.valid ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-red-50 border-red-200 text-red-700'}`}>
                  {proofResult.reason}
                </div>
              )}
            </div>

            <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200 space-y-2">
              <div className="font-bold text-zinc-900">Re-Seal History &amp; Enterprise Roadmap</div>
              {deltaHistory.length > 0 ? (
                deltaHistory.map((h, i) => (
                  <div key={i} className="p-1.5 rounded bg-white border border-zinc-200 text-zinc-800">
                    <strong>{h.classification}</strong> · {h.timestamp} — {h.reviewer_note}
                  </div>
                ))
              ) : (
                <div className="text-zinc-500">No human-approved delta re-seals yet.</div>
              )}
              <div className="pt-1 border-t border-zinc-200 flex flex-wrap gap-1">
                {(diag?.enterprise_roadmap || []).map((item) => (
                  <span
                    key={item.item}
                    className="stamp text-[9px] px-1.5 py-0.5 rounded bg-white border-zinc-200 text-zinc-600"
                  >
                    {item.item} · ROADMAP
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

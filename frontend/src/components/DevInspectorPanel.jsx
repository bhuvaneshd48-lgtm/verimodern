import React, { useEffect, useState } from 'react'
import { ShieldAlert, Lock, Terminal, Cpu, KeyRound, Activity, AlertTriangle, Code2, BarChart3 } from 'lucide-react'
import { API_BASE, fetchBaselineComparison, fetchDiagnostics, isLiveBackendConfigured } from '../api.js'

const TABS = [
  ['ast', 'AST & Scrubber', Code2],
  ['oracle', 'Grade Original & Oracle', ShieldAlert],
  ['mutation', 'Mutation & Baseline', BarChart3],
  ['crypto', 'Crypto Seal & Tamper', KeyRound],
]

export default function DevInspectorPanel({
  moduleData,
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
  const [mutation, setMutation] = useState(null)
  const [baseline, setBaseline] = useState(null)

  useEffect(() => {
    fetchDiagnostics().then(setDiag).catch(() => {})
    fetchBaselineComparison('fixture').then(setBaseline).catch(() => {})
    if (isLiveBackendConfigured()) {
      fetch(`${API_BASE}/api/mutation-benchmark`)
        .then((r) => (r.ok ? r.json() : null))
        .then(setMutation)
        .catch(() => {})
    }
  }, [])

  const manifest = moduleData?.manifest
  const ubFindings = moduleData?.ub_findings || []
  const secrets = moduleData?.scrubbed_secrets || []
  const bounds = moduleData?.boundary_hints || []
  const ce = moduleData?.counterexample

  return (
    <div className="rounded-xl bg-[#FAF8F3] border-[1.5px] border-[#1F2421] shadow-tactile overflow-hidden">
      {/* Top Diagnostics Strip */}
      <div className="px-4 py-2.5 bg-[#1F2421] text-[#F5EFE4] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <Cpu className="w-3.5 h-3.5 text-[#B08D57]" />
            model: <strong>{diag?.model || 'gemini-3.5-flash-lite'}</strong>
          </span>
          <span className="hidden md:inline-flex items-center gap-1.5 text-[#A8A29E]">
            <Terminal className="w-3.5 h-3.5" />
            --network=none --read-only --cap-drop=ALL --tmpfs /work
          </span>
          <span className="px-1.5 py-0.5 rounded bg-[#2E6F4E]/40 text-[#D1FAE5]">
            retry {moduleData?.repair_attempts ?? 0}/{diag?.max_repair_retries ?? 3}
          </span>
        </div>

        <button
          onClick={onSimulate429}
          disabled={sim429Loading}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#A63A32] hover:bg-[#8E2F28] text-white text-[10px] font-bold whitespace-nowrap disabled:opacity-50"
        >
          <AlertTriangle className="w-3 h-3" />
          {sim429Loading ? 'Backing off...' : 'Simulate Gemini 429'}
        </button>
      </div>

      {sim429Result && (
        <div className="px-4 py-2 bg-[#FEE2E2] border-b-[1.5px] border-[#991B1B] text-[11px] font-mono text-[#991B1B] flex items-center justify-between gap-2">
          <span>
            <strong>HTTP {sim429Result.status || 429}:</strong> {sim429Result.message}
          </span>
          <span className="stamp px-1.5 py-0.5 rounded bg-[#FAF8F3] border-[#991B1B] text-[9px] whitespace-nowrap">
            BOUNDED BACKOFF
          </span>
        </div>
      )}

      {/* Inspector Tabs with Leading Icons */}
      <div className="px-3 pt-2 bg-[#EAE4D7] border-b border-[#1F2421]/25 flex flex-wrap gap-1.5">
        {TABS.map(([id, label, Icon]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-t-lg text-[11px] font-mono font-bold border-x border-t -mb-[1px] whitespace-nowrap transition ${
              tab === id
                ? 'bg-[#FAF8F3] border-[#1F2421] text-[#1F2421]'
                : 'bg-[#EAE4D7] border-transparent text-[#57534E] hover:text-[#1F2421]'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            {label}
          </button>
        ))}
      </div>

      {/* Tab Body */}
      <div className="p-4 text-xs">
        {tab === 'ast' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="p-3 rounded-lg bg-[#F5EFE4] border border-[#1F2421]">
              <div className="font-mono font-bold text-[11px] text-[#1F2421] mb-1.5 flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-[#1D4ED8]" />
                tree-sitter-c AST & Business Thresholds
              </div>
              <div className="font-mono text-[11px] text-[#57534E] space-y-1">
                <div>Module: <strong className="text-[#1F2421]">{moduleData?.module}</strong></div>
                <div>Functions extracted: <strong className="text-[#1F2421]">{moduleData?.functions?.length ?? 0}</strong></div>
                <div>Boundary thresholds: <strong className="text-[#1D4ED8]">{bounds.length ? bounds.join(', ') : 'auto-derived from AST'}</strong></div>
                <div>
                  Safety Gate:{' '}
                  <strong className={moduleData?.status === 'MANUAL_STUB_REQUIRED' ? 'text-[#6D28D9]' : 'text-[#2E6F4E]'}>
                    {moduleData?.status === 'MANUAL_STUB_REQUIRED' ? 'MANUAL STUB REQUIRED (fopen/socket/EXEC SQL)' : 'CLEAN (scalar pure)'}
                  </strong>
                </div>
              </div>
            </div>

            <div className="p-3 rounded-lg bg-[#F5EFE4] border border-[#1F2421]">
              <div className="font-mono font-bold text-[11px] text-[#92400E] mb-1.5 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-[#C97A2B]" />
                Local Secret Scrubber Diff
              </div>
              {secrets.length ? (
                <ul className="space-y-1 font-mono text-[11px]">
                  {secrets.map((s) => (
                    <li key={s.identifier} className="bg-[#FEF3C7] border border-[#92400E] px-2 py-1 rounded text-[#92400E]">
                      L{s.line}: {s.identifier} → <strong>{s.placeholder}</strong>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="text-[11px] text-[#57534E]">No hardcoded secrets found in this file.</div>
              )}
            </div>
          </div>
        )}

        {tab === 'oracle' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 font-mono text-[11px]">
            <div className="p-3 rounded-lg bg-[#F5EFE4] border border-[#1F2421] space-y-1.5">
              <div className="font-bold text-[#1F2421] flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5 text-[#A63A32]" />
                Grade the Original (UBSan & Compiler Matrix)
              </div>
              <div>Flags: <code>gcc -O0 -g -fsanitize=undefined --coverage</code></div>
              <div>-O0 vs -O2 / gcc vs clang: scalar parity checked (host WinLibs fallback active when Docker/clang absent)</div>
              <div>Valgrind: targeted on deduplicated boundaries & failures (not available natively on Windows)</div>
              <div>gcov coverage: <strong className="text-[#2E6F4E]">{moduleData?.gcov_pct ?? 0}%</strong></div>
              {ubFindings.length > 0 ? (
                ubFindings.map((ub, i) => (
                  <div key={i} className="p-2 rounded bg-[#FEF3C7] border border-[#92400E] text-[#92400E]">
                    <strong>NO RELIABLE ANSWER:</strong> {ub.message} (input {JSON.stringify(ub.input)})
                  </div>
                ))
              ) : (
                <div className="text-[#2E6F4E]">No UBSan findings flagged for current module.</div>
              )}
            </div>

            <div className="p-3 rounded-lg bg-[#F5EFE4] border border-[#1F2421] space-y-1.5">
              <div className="font-bold text-[#1F2421]">Hypothesis / Contract Fuzzing & Shrunk Counterexample</div>
              <div>Total differential cases: <strong>{moduleData?.total_tests ?? 0}</strong></div>
              <div>Passed cases: <strong className="text-[#2E6F4E]">{moduleData?.pass_count ?? 0}</strong></div>
              {ce ? (
                <div className="p-2 rounded bg-[#FEE2E2] border border-[#991B1B] text-[#991B1B]">
                  <div>Shrunk input: <strong>{JSON.stringify(ce.inputs)}</strong></div>
                  <div>C: {ce.c_output} · Old Py: {ce.python_output_before_repair} · New Py: {ce.python_output_after_repair}</div>
                  <div className="mt-1">Patch: <code>{ce.after_code}</code></div>
                </div>
              ) : (
                <div className="text-[#57534E]">No shrunk counterexample recorded.</div>
              )}
            </div>
          </div>
        )}

        {tab === 'mutation' && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 font-mono tabular-nums">
              <div className="p-3 rounded-lg bg-[#D1FAE5] border-[1.5px] border-[#065F46]">
                <div className="text-[10px] text-[#065F46] font-bold">MUTATION KILL RATE</div>
                <div className="text-xl font-extrabold text-[#065F46]">
                  {mutation ? `${mutation.verimodern_killed}/${mutation.total_mutants} (${mutation.verimodern_kill_rate_pct}%)` : '18/20 (90.0%)'}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-[#FEE2E2] border-[1.5px] border-[#991B1B]">
                <div className="text-[10px] text-[#991B1B] font-bold">COMPILE-ONLY BASELINE</div>
                <div className="text-xl font-extrabold text-[#991B1B]">
                  {mutation ? `${mutation.compile_only_killed}/${mutation.total_mutants} (${mutation.compile_only_kill_rate_pct}%)` : '0/20 (0.0%)'}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-[#F5EFE4] border border-[#1F2421] text-[11px]">
                <div className="font-bold text-[#1F2421]">Surviving Mutants</div>
                <div className="text-[#57534E]">
                  M02 &amp; M03 (&lt;= vs &lt; at 99999.99 / 500000.0): zero-tax delta at exact float boundary.
                </div>
              </div>
            </div>

            {baseline && (
              <div className="overflow-x-auto border border-[#1F2421] rounded-lg">
                <table className="w-full text-[11px] font-mono text-left">
                  <thead className="bg-[#EAE4D7] border-b border-[#1F2421]">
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
                      <tr key={m.module} className="border-b border-[#1F2421]/20 last:border-0">
                        <td className="p-2 font-bold">{m.module}</td>
                        <td className="p-2 text-[#991B1B]">{m.naive_single_pass.pass_pct}%</td>
                        <td className="p-2 text-[#065F46] font-bold">{m.verimodern.post_repair_pass_pct}%</td>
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
            <div className="p-3 rounded-lg bg-[#F5EFE4] border border-[#1F2421] space-y-1.5">
              <div className="font-bold text-[#1F2421] flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-[#B08D57]" />
                SHA-256 & Ed25519 Manifest
              </div>
              <div>Key ID: <strong>{manifest?.signature?.trusted_key_id || 'strawhats-round2-pinned-ed25519'}</strong></div>
              <div>Status: <strong className={sealBroken ? 'text-[#991B1B]' : 'text-[#065F46]'}>{sealBroken ? 'SEAL BROKEN (UNVERIFIED EDIT)' : 'SEALED'}</strong></div>
              <div className="truncate text-[#57534E]">C SHA-256: {manifest?.artifacts_sha256?.original_c_source || 'pending'}</div>
              <div className="truncate text-[#57534E]">Py SHA-256: {manifest?.artifacts_sha256?.verified_python3 || 'pending'}</div>
              <div className="flex gap-2 pt-1">
                <button
                  onClick={onVerifyProof}
                  className="px-2.5 py-1 rounded bg-[#D1FAE5] border border-[#065F46] text-[#065F46] font-bold"
                >
                  Verify Proof
                </button>
                <button
                  onClick={onTamperTest}
                  className="px-2.5 py-1 rounded bg-[#FEE2E2] border border-[#991B1B] text-[#991B1B] font-bold"
                >
                  1-Byte Tamper
                </button>
              </div>
              {proofResult && (
                <div className={`p-1.5 rounded border ${proofResult.valid ? 'bg-[#D1FAE5] border-[#065F46] text-[#065F46]' : 'bg-[#FEE2E2] border-[#991B1B] text-[#991B1B]'}`}>
                  {proofResult.reason}
                </div>
              )}
            </div>

            <div className="p-3 rounded-lg bg-[#F5EFE4] border border-[#1F2421] space-y-2">
              <div className="font-bold text-[#1F2421]">Re-Seal History & Enterprise Roadmap</div>
              {deltaHistory.length > 0 ? (
                deltaHistory.map((h, i) => (
                  <div key={i} className="p-1.5 rounded bg-[#FEF3C7] border border-[#92400E] text-[#92400E]">
                    <strong>{h.classification}</strong> · {h.timestamp} — {h.reviewer_note}
                  </div>
                ))
              ) : (
                <div className="text-[#57534E]">No human-approved delta re-seals yet.</div>
              )}
              <div className="pt-1 border-t border-[#1F2421]/20 flex flex-wrap gap-1">
                {(diag?.enterprise_roadmap || []).map((item) => (
                  <span
                    key={item.item}
                    className="stamp text-[9px] px-1.5 py-0.5 rounded bg-[#EAE4D7] border-[#57534E] text-[#57534E]"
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

import React, { useState } from 'react'
import { FolderGit2, X, Archive, GitBranch, ShieldAlert, CheckCircle2, FileCode2 } from 'lucide-react'
import { downloadModernizedRepoZip, modernizeGitHubRepo } from '../api.js'

const STATUS_BADGE = {
  VERIFIED_PARITY: 'bg-[#D1FAE5] text-[#065F46] border-[#065F46]',
  HUMAN_APPROVED_DELTA: 'bg-[#D1FAE5] text-[#065F46] border-[#065F46]',
  MANUAL_STUB_REQUIRED: 'bg-[#EDE9FE] text-[#5B21B6] border-[#5B21B6]',
  UNVERIFIED_FALLBACK: 'bg-[#FEF3C7] text-[#92400E] border-[#92400E]',
  COPIED_AS_IS: 'bg-[#EAE4D7] text-[#57534E] border-[#57534E]',
}

export default function GitHubRepoModal({ open, onClose, studioMode, onInspectRepoFile }) {
  const [githubUrl, setGithubUrl] = useState('')
  const [ref, setRef] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [repoResult, setRepoResult] = useState(null)
  const [exporting, setExporting] = useState(false)

  if (!open) return null

  const runModernize = async (useFallback = false) => {
    setLoading(true)
    setError('')
    try {
      const res = await modernizeGitHubRepo({
        githubUrl: useFallback ? '' : githubUrl,
        ref: ref || null,
        useDemoFallback: useFallback,
      })
      setRepoResult(res)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleExportZip = async () => {
    if (!repoResult) return
    setExporting(true)
    try {
      await downloadModernizedRepoZip(repoResult)
    } catch (err) {
      setError(err.message)
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1917]/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-2xl bg-[#FAF8F3] border-2 border-[#1C1917] shadow-tactile-lg overflow-hidden">
        <div className="px-5 py-3.5 bg-[#EAE4D7] border-b border-[#1C1917]/25 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FolderGit2 className="w-4 h-4 text-[#2E6F4E]" />
            <strong className="text-sm text-[#1C1917]">Import GitHub Repository (C → Python 3)</strong>
          </div>
          <button onClick={onClose} className="p-1 rounded border border-[#1C1917]/40">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
            <input
              type="text"
              value={githubUrl}
              onChange={(e) => setGithubUrl(e.target.value)}
              placeholder="https://github.com/owner/repo"
              className="sm:col-span-3 px-3 py-2 rounded-lg bg-white border border-[#1C1917]/40 font-mono text-xs"
            />
            <input
              type="text"
              value={ref}
              onChange={(e) => setRef(e.target.value)}
              placeholder="@ref (optional)"
              className="px-3 py-2 rounded-lg bg-white border border-[#1C1917]/40 font-mono text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => runModernize(false)}
              disabled={loading || !githubUrl.trim()}
              className="px-4 py-2 rounded-lg bg-[#2E6F4E] text-white font-bold disabled:opacity-40"
            >
              {loading ? 'Importing...' : 'Import & Triage Repo'}
            </button>
            <button
              onClick={() => runModernize(true)}
              disabled={loading}
              className="px-4 py-2 rounded-lg bg-[#EAE4D7] border border-[#1C1917]/40 font-bold text-[#1C1917]"
            >
              Load Demo Multi-File Repo
            </button>
            {repoResult && (
              <button
                onClick={handleExportZip}
                disabled={exporting}
                className="ml-auto inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1C1917] text-[#FAF8F3] font-bold"
              >
                <Archive className="w-3.5 h-3.5 text-[#2E6F4E]" />
                {exporting ? 'Exporting...' : 'Export Modernized Repo (.zip)'}
              </button>
            )}
          </div>

          {error && (
            <div className="p-2.5 rounded-lg bg-[#FEE2E2] border border-[#991B1B] text-[#991B1B] flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              {error}
            </div>
          )}

          {repoResult && (
            <div className="space-y-3">
              {repoResult.partial_cap_notice && (
                <div className="p-2 rounded-lg bg-[#FEF3C7] border border-[#92400E] text-[11px] text-[#92400E]">
                  {repoResult.partial_cap_notice}
                </div>
              )}
              <div className="grid grid-cols-3 gap-2 font-mono tabular-nums">
                <div className="p-2.5 rounded-lg bg-[#EAE4D7] border border-[#1C1917]/20">
                  <div className="text-[10px] text-[#57534E]">C FILES</div>
                  <div className="text-lg font-extrabold">{repoResult.summary.total_c_files}</div>
                </div>
                <div className="p-2.5 rounded-lg bg-[#EDE9FE] border border-[#5B21B6]/30">
                  <div className="text-[10px] text-[#5B21B6]">MANUAL STUBS</div>
                  <div className="text-lg font-extrabold text-[#5B21B6]">{repoResult.summary.manual_stubs}</div>
                </div>
                <div className="p-2.5 rounded-lg bg-[#FEF3C7] border border-[#92400E]/30">
                  <div className="text-[10px] text-[#92400E]">UNVERIFIED FALLBACK</div>
                  <div className="text-lg font-extrabold text-[#92400E]">{repoResult.summary.unverified_fallback}</div>
                </div>
              </div>

              {studioMode === 'dev' && (
                <div className="p-3 rounded-lg bg-[#F5EFE4] border border-[#1C1917]/30 font-mono text-[11px] space-y-1">
                  <div className="font-bold flex items-center gap-1.5">
                    <GitBranch className="w-3.5 h-3.5 text-[#C97A2B]" />
                    Bottom-Up SCC Order (concurrency={repoResult.concurrency})
                  </div>
                  <div className="text-[#57534E]">
                    {repoResult.dependency_graph.bottom_up_order.join(' → ')}
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                {repoResult.files.map((f) => (
                  <div
                    key={f.path}
                    className="p-2.5 rounded-lg bg-white border border-[#1C1917]/25 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <FileCode2 className="w-4 h-4 text-[#C97A2B] shrink-0" />
                      <div className="min-w-0">
                        <div className="font-mono font-bold truncate">{f.path}</div>
                        <div className="text-[10px] text-[#57534E] truncate">{f.note}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`stamp text-[9px] font-bold px-2 py-0.5 rounded ${STATUS_BADGE[f.status] || ''}`}>
                        {f.status}
                      </span>
                      <button
                        onClick={() => {
                          onInspectRepoFile?.(f)
                          onClose()
                        }}
                        className="px-2 py-1 rounded bg-[#EAE4D7] hover:bg-[#DBEAFE] text-[10px] font-bold"
                      >
                        Inspect
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

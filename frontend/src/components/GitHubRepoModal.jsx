import React, { useState } from 'react'
import { FolderGit2, X, Archive, GitBranch, ShieldAlert, CheckCircle2, FileCode2 } from 'lucide-react'
import { downloadModernizedRepoZip, modernizeGitHubRepo } from '../api.js'

const STATUS_BADGE = {
  VERIFIED_PARITY: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  HUMAN_APPROVED_DELTA: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  MANUAL_STUB_REQUIRED: 'bg-zinc-100 text-zinc-700 border-zinc-200',
  UNVERIFIED_FALLBACK: 'bg-amber-50 text-amber-700 border-amber-200',
  COPIED_AS_IS: 'bg-zinc-50 text-zinc-600 border-zinc-200',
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/40 backdrop-blur-sm p-4">
      <div className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-2xl bg-white border border-zinc-200 shadow-xl overflow-hidden">
        <div className="px-5 py-3.5 bg-zinc-50 border-b border-zinc-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FolderGit2 className="w-4 h-4 text-blue-600" />
            <strong className="text-sm text-zinc-900">Import GitHub Repository (C → Python 3)</strong>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg border border-zinc-200 text-zinc-600 hover:bg-zinc-100">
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
              className="sm:col-span-3 px-3 py-2 rounded-lg bg-white border border-zinc-200 font-mono text-xs"
            />
            <input
              type="text"
              value={ref}
              onChange={(e) => setRef(e.target.value)}
              placeholder="@ref (optional)"
              className="px-3 py-2 rounded-lg bg-white border border-zinc-200 font-mono text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => runModernize(false)}
              disabled={loading || !githubUrl.trim()}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold disabled:opacity-40"
            >
              {loading ? 'Importing...' : 'Import & Triage Repo'}
            </button>
            <button
              onClick={() => runModernize(true)}
              disabled={loading}
              className="px-4 py-2 rounded-lg bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 font-bold text-zinc-800"
            >
              Load Demo Multi-File Repo
            </button>
            {repoResult && (
              <button
                onClick={handleExportZip}
                disabled={exporting}
                className="ml-auto inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-zinc-900 text-white font-bold"
              >
                <Archive className="w-3.5 h-3.5 text-emerald-400" />
                {exporting ? 'Exporting...' : 'Export Modernized Repo (.zip)'}
              </button>
            )}
          </div>

          {error && (
            <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              {error}
            </div>
          )}

          {repoResult && (
            <div className="space-y-3">
              {repoResult.partial_cap_notice && (
                <div className="p-2 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-800">
                  {repoResult.partial_cap_notice}
                </div>
              )}
              <div className="grid grid-cols-3 gap-2 font-mono tabular-nums">
                <div className="p-2.5 rounded-lg bg-zinc-50 border border-zinc-200">
                  <div className="text-[10px] text-zinc-500">C FILES</div>
                  <div className="text-lg font-extrabold text-zinc-900">{repoResult.summary.total_c_files}</div>
                </div>
                <div className="p-2.5 rounded-lg bg-zinc-50 border border-zinc-200">
                  <div className="text-[10px] text-zinc-500">MANUAL STUBS</div>
                  <div className="text-lg font-extrabold text-zinc-900">{repoResult.summary.manual_stubs}</div>
                </div>
                <div className="p-2.5 rounded-lg bg-zinc-50 border border-zinc-200">
                  <div className="text-[10px] text-zinc-500">UNVERIFIED FALLBACK</div>
                  <div className="text-lg font-extrabold text-zinc-900">{repoResult.summary.unverified_fallback}</div>
                </div>
              </div>

              {studioMode === 'dev' && (
                <div className="p-3 rounded-lg bg-zinc-50 border border-zinc-200 font-mono text-[11px] space-y-1">
                  <div className="font-bold flex items-center gap-1.5 text-zinc-900">
                    <GitBranch className="w-3.5 h-3.5 text-blue-600" />
                    Bottom-Up SCC Order (concurrency={repoResult.concurrency})
                  </div>
                  <div className="text-zinc-600">
                    {repoResult.dependency_graph.bottom_up_order.join(' → ')}
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                {repoResult.files.map((f) => (
                  <div
                    key={f.path}
                    className="p-2.5 rounded-lg bg-white border border-zinc-200 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <FileCode2 className="w-4 h-4 text-blue-600 shrink-0" />
                      <div className="min-w-0">
                        <div className="font-mono font-bold truncate text-zinc-900">{f.path}</div>
                        <div className="text-[10px] text-zinc-500 truncate">{f.note}</div>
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
                        className="px-2 py-1 rounded bg-zinc-100 hover:bg-blue-50 hover:text-blue-700 text-[10px] font-bold text-zinc-800"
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

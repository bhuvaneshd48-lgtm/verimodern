import React, { useEffect, useRef, useState } from 'react'
import Editor from '@monaco-editor/react'
import {
  ArrowLeft,
  ShieldCheck,
  ShieldAlert,
  Lock,
  Upload,
  Play,
  FileDown,
  Archive,
  CheckCircle2,
  XCircle,
  Pencil,
  RefreshCw,
  IndianRupee,
  Printer,
  X,
  AlertTriangle,
  Ban,
  User,
  Wrench,
  Minus,
  Plus,
  FolderGit2,
} from 'lucide-react'
import {
  SAMPLE_NAMES,
  analyzeModule,
  computeMoneyImpact,
  downloadAuditBundle,
  fetchChangeReport,
  rerunAndReseal,
  runCustomInput,
  submitReviewDecision,
  verifyManifest,
} from '../api.js'
import MochiCompanion from './MochiCompanion.jsx'
import DevInspectorPanel from './DevInspectorPanel.jsx'
import GitHubRepoModal from './GitHubRepoModal.jsx'
import InfoTip from './InfoTip.jsx'

function getInitialMode() {
  if (typeof window === 'undefined') return 'user'
  const param = new URLSearchParams(window.location.search).get('mode')
  return param === 'dev' ? 'dev' : 'user'
}

function getDefaultParams(moduleData, activeFn) {
  if (activeFn?.parameters?.length) return activeFn.parameters
  if (moduleData?.module === 'tax_payroll.c') {
    return [
      { name: 'monthly', c_type: 'int' },
      { name: 'adj', c_type: 'int' },
    ]
  }
  if (moduleData?.module === 'payroll_tax.c') {
    return [
      { name: 'gross_salary', c_type: 'double' },
      { name: 'regime_code', c_type: 'int' },
    ]
  }
  if (moduleData?.module === 'ledger_modulo.c') {
    return [
      { name: 'delta_amount', c_type: 'int' },
      { name: 'num_buckets', c_type: 'int' },
    ]
  }
  return []
}

function getDefaultCustomInputs(params) {
  const defaults = {}
  params.forEach((p) => {
    if (p.name === 'monthly') defaults[p.name] = 35000
    else if (p.name === 'adj') defaults[p.name] = -7
    else if (p.name === 'gross_salary') defaults[p.name] = 100005.0
    else if (p.name === 'regime_code') defaults[p.name] = 1
    else if (p.name === 'delta_amount') defaults[p.name] = -7
    else if (p.name === 'num_buckets') defaults[p.name] = 3
    else defaults[p.name] = 0
  })
  return defaults
}

function computeMochiState({ loading, sealBroken, moduleData, proofResult, customResult }) {
  if (sealBroken || (proofResult && !proofResult.valid)) {
    return {
      state: 'MISMATCH',
      caption: sealBroken
        ? 'Code edited! Ed25519 seal is broken — click Rerun & Re-Seal to re-verify.'
        : proofResult.reason,
    }
  }
  if (customResult && customResult.status === 'SANDBOX_ERROR') {
    return { state: 'MISMATCH', caption: `Sandbox error: ${customResult.error || 'Could not compile C.'}` }
  }
  if (customResult && !customResult.matched) {
    return {
      state: 'MISMATCH',
      caption: `Divergence caught: C=${customResult.c_output} vs Python=${customResult.python_output}.`,
    }
  }
  if (loading) return { state: 'TESTING', caption: 'Parsing C, scrubbing secrets, and running oracle checks...' }
  if (!moduleData) return { state: 'IDLE', caption: null }
  if (moduleData.status === 'MANUAL_STUB_REQUIRED') {
    return { state: 'MANUAL_STUB', caption: 'Side-effecting I/O quarantined upfront — human adapter required.' }
  }
  if (moduleData.status === 'VERIFIED_AFTER_REPAIR' || moduleData.status === 'VERIFIED' || moduleData.status === 'HUMAN_APPROVED_DELTA') {
    return {
      state: 'VERIFIED',
      caption: `Ready for review: ${moduleData.pass_count}/${moduleData.total_tests} tested cases match.`,
    }
  }
  return { state: 'IDLE', caption: null }
}

export default function VerificationStudio({
  onBackToLanding,
  initialSample = null,
  voiceAction = null,
  onModuleChange = null,
}) {
  const defaultSample = initialSample || (SAMPLE_NAMES.includes('tax_payroll.c') ? 'tax_payroll.c' : SAMPLE_NAMES[0])
  const [selectedSample, setSelectedSample] = useState(defaultSample)
  const [uploadedSamples, setUploadedSamples] = useState({})
  const [studioMode, setStudioMode] = useState(getInitialMode) // 'user' | 'dev'
  const [liveGemini, setLiveGemini] = useState(false) // OFF by default so tokens aren't wasted
  const useFixture = !liveGemini
  const [moduleData, setModuleData] = useState(null)
  const [pythonDraft, setPythonDraft] = useState('')
  const [sealBroken, setSealBroken] = useState(false)
  const [behaviourMode, setBehaviourMode] = useState('preserve') // 'preserve' | 'intentional'
  const [reviewState, setReviewState] = useState('pending_review')
  const [reviewerNote, setReviewerNote] = useState('')
  const [deltaHistory, setDeltaHistory] = useState([])
  const [selectedMapEntry, setSelectedMapEntry] = useState(null)

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [moneyImpact, setMoneyImpact] = useState(null)

  const [customInputs, setCustomInputs] = useState({})
  const [customResult, setCustomResult] = useState(null)
  const [customError, setCustomError] = useState('')
  const [customLoading, setCustomLoading] = useState(false)

  const [proofResult, setProofResult] = useState(null)
  const [resealLoading, setResealLoading] = useState(false)
  const [bundleLoading, setBundleLoading] = useState(false)
  const [reportModal, setReportModal] = useState(null)
  const [sim429Loading, setSim429Loading] = useState(false)
  const [sim429Result, setSim429Result] = useState(null)
  const [confirmReject, setConfirmReject] = useState(false)
  const [toastMsg, setToastMsg] = useState('')
  const [showRepoModal, setShowRepoModal] = useState(false)

  const pyEditorRef = useRef(null)
  const pyMonacoRef = useRef(null)
  const pyDecorationsRef = useRef([])
  const fileInputRef = useRef(null)

  // Keep URL query param ?mode=user | ?mode=dev in sync
  const switchMode = (nextMode) => {
    setStudioMode(nextMode)
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href)
      url.searchParams.set('mode', nextMode)
      window.history.replaceState({}, '', url.toString())
    }
  }

  const loadSample = async (name, cCode = null, fixtureMode = useFixture) => {
    setLoading(true)
    setError('')
    setCustomResult(null)
    setCustomError('')
    setProofResult(null)
    setSealBroken(false)
    setSelectedMapEntry(null)
    setMoneyImpact(null)
    setSim429Result(null)
    setReviewState('pending_review')
    setReviewerNote('')
    setBehaviourMode('preserve')
    try {
      const data = await analyzeModule({ moduleName: name, cCode, useFixture: fixtureMode })
      setModuleData(data)
      setPythonDraft(data.python_code || '')
      onModuleChange?.(data)
      const fn = data.functions?.[0]
      const params = getDefaultParams(data, fn)
      setCustomInputs(getDefaultCustomInputs(params))

      if (data.raw_python_code && fn?.name && data.status !== 'MANUAL_STUB_REQUIRED') {
        computeMoneyImpact({
          module_name: data.module,
          function_name: fn.name,
          python_code: data.python_code,
          raw_python_code: data.raw_python_code,
          record_count: 1000,
        })
          .then(setMoneyImpact)
          .catch(() => {})
      }
    } catch (err) {
      setError(err.message || 'Failed to analyze module')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const customCode = uploadedSamples[selectedSample] || null
    loadSample(selectedSample, customCode, customCode ? !liveGemini : useFixture)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedSample])

  // Keyboard shortcuts: Shift+D toggles User|Dev Mode, Cmd/Ctrl+Enter runs custom check
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.shiftKey && (e.key === 'D' || e.key === 'd') && !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) {
        e.preventDefault()
        switchMode(studioMode === 'user' ? 'dev' : 'user')
      } else if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        e.preventDefault()
        handleRunCustom()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studioMode, customInputs, moduleData, pythonDraft])

  useEffect(() => {
    if (!voiceAction) return
    if (voiceAction.type === 'select_sample' && voiceAction.sample) {
      setSelectedSample(voiceAction.sample)
    } else if (voiceAction.type === 'run_custom') {
      handleRunCustom()
    } else if (voiceAction.type === 'verify_proof') {
      handleVerifyProof(false)
    } else if (voiceAction.type === 'tamper_proof') {
      handleVerifyProof(true)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voiceAction])

  const activeFn = moduleData?.functions?.[0] || null
  const activeParams = getDefaultParams(moduleData, activeFn)
  const verdicts = moduleData?.verdict_counts || {
    MATCH: moduleData?.pass_count ?? 0,
    MISMATCH: Math.max(0, (moduleData?.total_tests ?? 0) - (moduleData?.pass_count ?? 0)),
    NO_RELIABLE_ANSWER: (moduleData?.ub_findings || []).length,
    NOT_TESTED: moduleData?.status === 'MANUAL_STUB_REQUIRED' ? 1 : 0,
  }

  const handleCLineClick = (cLine) => {
    const map = moduleData?.line_map || activeFn?.line_map || []
    const entry = map.find((m) => cLine >= m.c_lines[0] && cLine <= m.c_lines[1])
    if (!entry) return
    setSelectedMapEntry(entry)
    if (pyEditorRef.current && pyMonacoRef.current) {
      const [start, end] = entry.py_lines
      pyDecorationsRef.current = pyEditorRef.current.deltaDecorations(pyDecorationsRef.current, [
        {
          range: new pyMonacoRef.current.Range(start, 1, end, 1),
          options: { isWholeLine: true, className: 'monaco-line-highlight' },
        },
      ])
      pyEditorRef.current.revealLineInCenter(start)
    }
  }

  const handlePythonEdit = (value) => {
    const next = value ?? ''
    setPythonDraft(next)
    if (moduleData && next.trim() !== (moduleData.python_code || '').trim()) {
      setSealBroken(true)
      setProofResult({
        valid: false,
        reason: 'SEAL BROKEN: Python code was edited after Ed25519 signing. Click Rerun & Re-Seal.',
      })
    } else {
      setSealBroken(false)
    }
  }

  const handleUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const text = await file.text()
    setUploadedSamples((prev) => ({ ...prev, [file.name]: text }))
    setSelectedSample(file.name)
    if (!liveGemini) {
      setError('Live AI is OFF (0 tokens used). Turn on "AI: ON" in the top bar to translate custom uploaded .c files with Gemini.')
      e.target.value = ''
      return
    }
    await loadSample(file.name, text, false)
    e.target.value = ''
  }

  const handleRunCustom = async () => {
    if (!moduleData || !activeFn) return
    setCustomLoading(true)
    setCustomError('')
    setCustomResult(null)
    try {
      const numericInputs = {}
      Object.entries(customInputs).forEach(([k, v]) => {
        const num = Number(v)
        if (!Number.isFinite(num)) throw new Error(`Invalid numeric value for ${k}`)
        numericInputs[k] = num
      })
      const res = await runCustomInput({
        moduleName: moduleData.module,
        functionName: activeFn.name,
        cCode: moduleData.original_c_code || moduleData.c_code,
        pythonCode: pythonDraft || moduleData.python_code,
        inputs: numericInputs,
      })
      setCustomResult(res)
    } catch (err) {
      setCustomError(err.message)
    } finally {
      setCustomLoading(false)
    }
  }

  const handleVerifyProof = async (tamper = false) => {
    if (!moduleData?.manifest) return
    setProofResult(null)
    try {
      const payload = JSON.parse(JSON.stringify(moduleData.manifest))
      if (tamper) {
        payload.gcov_c_branch_coverage_pct = Number(
          (Number(payload.gcov_c_branch_coverage_pct || 0) + 0.1).toFixed(1)
        )
      }
      const res = await verifyManifest(payload)
      setProofResult({ ...res, tamperedAttempt: tamper })
    } catch (err) {
      setProofResult({ valid: false, reason: err.message, tamperedAttempt: tamper })
    }
  }

  const handleRerunAndReseal = async () => {
    if (!moduleData || !activeFn) return
    setResealLoading(true)
    setError('')
    try {
      const res = await rerunAndReseal({
        module_name: moduleData.module,
        function_name: activeFn.name,
        c_code: moduleData.original_c_code || moduleData.c_code,
        edited_python_code: pythonDraft,
        reviewer_note: reviewerNote || 'Reviewer approved delta.',
      })
      setSealBroken(false)
      setReviewState('edited')
      const entry = {
        classification: res.classification,
        timestamp: res.timestamp,
        reviewer_note: res.reviewer_note,
      }
      setDeltaHistory((prev) => [entry, ...prev])
      setModuleData((prev) =>
        prev
          ? {
              ...prev,
              status: res.status,
              python_code: pythonDraft,
              manifest: res.manifest,
              pass_count: res.sandbox_result?.pass_count ?? prev.pass_count,
              total_tests: res.sandbox_result?.total_tests ?? prev.total_tests,
              delta_history: [entry, ...(prev.delta_history || [])],
            }
          : prev
      )
      setProofResult({
        valid: true,
        reason: `HUMAN-APPROVED DELTA re-sealed at ${res.timestamp} with Ed25519.`,
      })
    } catch (err) {
      setError(err.message)
    } finally {
      setResealLoading(false)
    }
  }

  const handleReviewDecision = async (decision) => {
    if (!moduleData || !activeFn) return
    try {
      const res = await submitReviewDecision({
        module_name: moduleData.module,
        function_name: activeFn.name,
        decision,
        edited_python_code: decision === 'edited' ? pythonDraft : null,
      })
      setReviewState(res.review_state)
      setConfirmReject(false)
      setToastMsg(`Review recorded: ${res.review_state.toUpperCase()}`)
      setTimeout(() => setToastMsg(''), 3000)
    } catch (err) {
      setError(err.message)
    }
  }

  const handleOpenChangeReport = async () => {
    if (!moduleData) return
    try {
      const res = await fetchChangeReport({ ...moduleData, python_code: pythonDraft, delta_history: deltaHistory })
      setReportModal(res)
    } catch (err) {
      setError(err.message)
    }
  }

  const handleDownloadAuditBundle = async () => {
    if (!moduleData) return
    setBundleLoading(true)
    try {
      await downloadAuditBundle({ ...moduleData, python_code: pythonDraft, delta_history: deltaHistory })
    } catch (err) {
      setError(err.message)
    } finally {
      setBundleLoading(false)
    }
  }

  const handleSimulate429 = async () => {
    setSim429Loading(true)
    setSim429Result(null)
    try {
      await analyzeModule({
        moduleName: selectedSample,
        useFixture: true,
        simulate429: true,
      })
    } catch (err) {
      setSim429Result({ status: 429, message: err.message })
    } finally {
      setSim429Loading(false)
    }
  }

  const mochi = computeMochiState({ loading, sealBroken, moduleData, proofResult, customResult })
  const allSamples = [...SAMPLE_NAMES, ...Object.keys(uploadedSamples)]
  const secrets = moduleData?.scrubbed_secrets || []

  return (
    <div className="min-h-screen flex flex-col bg-[#F3EFE6] text-[#1C1917]">
      {/* Minimal Top Bar */}
      <header className="h-14 px-4 md:px-6 border-b-[1.5px] border-[#1C1917] bg-[#FAF8F3] flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            onClick={onBackToLanding}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#EAE4D7] border-[1.5px] border-[#1C1917] text-xs font-bold whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Overview</span>
          </button>

          <select
            value={selectedSample}
            onChange={(e) => setSelectedSample(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg bg-white border-[1.5px] border-[#1C1917] font-mono text-xs font-bold text-[#1C1917] max-w-[200px]"
          >
            {allSamples.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>

          <input ref={fileInputRef} type="file" accept=".c,.h" onChange={handleUpload} className="hidden" />
          <button
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FAF8F3] border-[1.5px] border-dashed border-[#1C1917] text-xs font-bold whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Upload .c</span>
          </button>

          <button
            onClick={() => setShowRepoModal(true)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#EAE4D7] hover:bg-[#FEF3C7] border-[1.5px] border-[#1C1917] text-xs font-bold whitespace-nowrap"
          >
            <FolderGit2 className="w-3.5 h-3.5 text-[#C97A2B]" />
            <span className="hidden lg:inline">Import GitHub Repo</span>
          </button>
        </div>

        {/* Center Segmented Toggle: User Mode | Dev Mode (with icons + Shift+D hint) */}
        <div className="inline-flex items-center p-0.5 rounded-lg bg-[#EAE4D7] border-[1.5px] border-[#1C1917] shadow-tactile-sm shrink-0">
          <button
            onClick={() => switchMode('user')}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded text-xs font-bold whitespace-nowrap transition ${
              studioMode === 'user' ? 'bg-[#2E6F4E] text-white' : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            <User className="w-3.5 h-3.5" />
            User Mode
          </button>
          <button
            onClick={() => switchMode('dev')}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded text-xs font-bold whitespace-nowrap transition ${
              studioMode === 'dev' ? 'bg-[#1C1917] text-[#FAF8F3]' : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
            title="Shortcut: Shift+D"
          >
            <Wrench className="w-3.5 h-3.5" />
            Dev Mode
            <kbd className="hidden lg:inline ml-1 px-1 py-0.2 rounded bg-white/15 text-[9px] font-mono">⇧D</kbd>
          </button>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => setLiveGemini((v) => !v)}
            title="Toggle Live Gemini API calls (OFF by default to save tokens)"
            className={`px-2.5 py-1.5 rounded-lg border-[1.5px] border-[#1C1917] text-[11px] font-mono font-bold whitespace-nowrap transition ${
              liveGemini
                ? 'bg-[#FEF3C7] text-[#92400E]'
                : 'bg-[#EAE4D7] text-[#57534E]'
            }`}
          >
            {liveGemini ? 'AI: ON (Live)' : 'AI: OFF (0 tokens)'}
          </button>

          <button
            onClick={handleDownloadAuditBundle}
            disabled={bundleLoading || !moduleData}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#059669] hover:bg-[#047857] text-white border-[1.5px] border-[#1C1917] shadow-tactile-sm text-xs font-bold whitespace-nowrap disabled:opacity-50"
          >
            <Archive className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{bundleLoading ? 'Bundling...' : 'Export Audit Bundle (.zip)'}</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 md:px-6 py-4 flex flex-col gap-4">
        {error && (
          <div className="p-3 rounded-lg bg-[#FEE2E2] border-[1.5px] border-[#991B1B] text-[#991B1B] text-xs font-semibold flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            {error}
          </div>
        )}

        {/* Dynamic Secret-Scrubbed Badge (always refreshed per file!) */}
        {secrets.length > 0 && (
          <div className="px-3.5 py-2 rounded-lg bg-[#FEF3C7] border-[1.5px] border-[#92400E] text-[#92400E] text-xs font-mono font-bold flex items-center justify-between gap-2 shadow-tactile-sm">
            <span className="inline-flex items-center gap-2">
              <Lock className="w-4 h-4 shrink-0" />
              SECRET SCRUBBED LOCALLY ({moduleData?.module}):{' '}
              {secrets.map((s) => `${s.identifier} → ${s.placeholder}`).join(' · ')}
            </span>
            <span className="hidden sm:inline text-[10px] uppercase">Original C kept local</span>
          </div>
        )}

        {/* 4 Honest Verdict Cards (Multi-signal: Color + Icon + Label + Count) */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 tabular-nums">
          <div className="p-3.5 rounded-2xl bg-[#D1FAE5] border border-[#065F46]/40">
            <div className="text-[10px] font-mono font-bold text-[#065F46] flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" /> MATCH
            </div>
            <div className="text-2xl font-mono font-extrabold text-[#065F46] mt-0.5">{verdicts.MATCH}</div>
          </div>
          <div className="p-3.5 rounded-2xl bg-[#FEE2E2] border border-[#991B1B]/40">
            <div className="text-[10px] font-mono font-bold text-[#991B1B] flex items-center gap-1.5">
              <XCircle className="w-3.5 h-3.5" /> MISMATCH
            </div>
            <div className="text-2xl font-mono font-extrabold text-[#991B1B] mt-0.5">{verdicts.MISMATCH}</div>
          </div>
          <div className="p-3.5 rounded-2xl bg-[#FEF3C7] border border-[#92400E]/40">
            <div className="text-[10px] font-mono font-bold text-[#92400E] flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5" /> NO RELIABLE ANSWER
            </div>
            <div className="text-2xl font-mono font-extrabold text-[#92400E] mt-0.5">{verdicts.NO_RELIABLE_ANSWER}</div>
          </div>
          <div className="p-3.5 rounded-2xl bg-[#EDE9FE] border border-[#5B21B6]/40">
            <div className="text-[10px] font-mono font-bold text-[#5B21B6] flex items-center gap-1.5">
              <Ban className="w-3.5 h-3.5" /> NOT TESTED
            </div>
            <div className="text-2xl font-mono font-extrabold text-[#5B21B6] mt-0.5">{verdicts.NOT_TESTED}</div>
          </div>
        </div>

        {/* 1-Click Starter Templates Strip (prevents blank empty state) */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-mono text-[11px] text-[#57534E]">Starter templates:</span>
          {['tax_payroll.c', 'ledger_modulo.c', 'legacy_io_audit.c'].map((tpl) => (
            <button
              key={tpl}
              onClick={() => setSelectedSample(tpl)}
              className={`px-2.5 py-1 rounded-lg font-mono text-[11px] border transition ${
                selectedSample === tpl
                  ? 'bg-[#2E6F4E] text-white border-[#1C1917] font-bold'
                  : 'bg-[#FAF8F3] text-[#1C1917] border-[#1C1917]/25 hover:bg-[#EAE4D7]'
              }`}
            >
              {tpl}
            </button>
          ))}
        </div>

        {/* Core Proof Map + Right Executive Inspector */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Proof Map (8 cols) */}
          <div className="lg:col-span-8 flex flex-col gap-4">
            {loading ? (
              <div className="h-[380px] rounded-xl bg-[#FAF8F3] border-[1.5px] border-[#1C1917] flex items-center justify-center gap-2 font-mono text-sm text-[#57534E]">
                <RefreshCw className="w-4 h-4 animate-spin text-[#1D4ED8]" />
                Running oracle verification on {selectedSample}...
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="rounded-xl border-[1.5px] border-[#1C1917] bg-[#FAF8F3] shadow-tactile overflow-hidden">
                  <div className="px-3 py-2 text-[11px] font-mono font-bold text-[#92400E] bg-[#FEF3C7] border-b-[1.5px] border-[#1C1917] flex justify-between">
                    <span>LEGACY C ({moduleData?.module})</span>
                    <span>click line</span>
                  </div>
                  <div className="h-[340px]">
                    <Editor
                      height="100%"
                      language="c"
                      theme="vs"
                      value={moduleData?.c_code || ''}
                      onMount={(editor) => {
                        editor.onMouseDown((e) => {
                          if (e.target?.position?.lineNumber) {
                            handleCLineClick(e.target.position.lineNumber)
                          }
                        })
                      }}
                      options={{
                        readOnly: true,
                        minimap: { enabled: false },
                        fontSize: 12,
                        fontFamily: 'JetBrains Mono, monospace',
                        scrollBeyondLastLine: false,
                      }}
                    />
                  </div>
                </div>

                <div
                  className={`rounded-xl border-[1.5px] bg-[#FAF8F3] shadow-tactile overflow-hidden ${
                    moduleData?.status === 'MANUAL_STUB_REQUIRED'
                      ? 'border-[#5B21B6]'
                      : sealBroken
                        ? 'border-[#DC2626]'
                        : 'border-[#1C1917]'
                  }`}
                >
                  <div
                    className={`px-3 py-2 text-[11px] font-mono font-bold border-b-[1.5px] flex justify-between ${
                      moduleData?.status === 'MANUAL_STUB_REQUIRED'
                        ? 'bg-[#EDE9FE] text-[#5B21B6] border-[#5B21B6]'
                        : sealBroken
                          ? 'bg-[#FEE2E2] text-[#991B1B] border-[#DC2626]'
                          : moduleData?.manifest?.signature?.signature_b64
                            ? 'bg-[#D1FAE5] text-[#065F46] border-[#1C1917]'
                            : 'bg-[#FEF3C7] text-[#92400E] border-[#1C1917]'
                    }`}
                  >
                    <span>
                      PYTHON 3{' '}
                      {moduleData?.status === 'MANUAL_STUB_REQUIRED'
                        ? '(QUARANTINED)'
                        : sealBroken
                          ? '(SEAL BROKEN)'
                          : '(EDITABLE)'}
                    </span>
                    <span>
                      {moduleData?.status === 'MANUAL_STUB_REQUIRED'
                        ? 'QUARANTINED — NOT TESTED'
                        : sealBroken
                          ? 'unverified edit'
                          : moduleData?.manifest?.signature?.signature_b64
                            ? 'Ed25519 sealed'
                            : 'UNVERIFIED — NOT SEALED'}
                    </span>
                  </div>
                  <div className="h-[340px]">
                    <Editor
                      height="100%"
                      language="python"
                      theme="vs"
                      value={pythonDraft}
                      onChange={handlePythonEdit}
                      onMount={(editor, monaco) => {
                        pyEditorRef.current = editor
                        pyMonacoRef.current = monaco
                      }}
                      options={{
                        readOnly: false,
                        minimap: { enabled: false },
                        fontSize: 12,
                        fontFamily: 'JetBrains Mono, monospace',
                        scrollBeyondLastLine: false,
                      }}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Selected Proof Map Line Detail */}
            {selectedMapEntry && (
              <div className="px-3.5 py-2.5 rounded-lg bg-[#DBEAFE] border-[1.5px] border-[#1E40AF] text-xs font-mono text-[#1E40AF]">
                <strong>C L{selectedMapEntry.c_lines[0]}–{selectedMapEntry.c_lines[1]} → Py L{selectedMapEntry.py_lines[0]}–{selectedMapEntry.py_lines[1]}</strong>
                {' · '}
                {selectedMapEntry.verdict || 'MATCH'} — {selectedMapEntry.note || 'Mapped line pair.'}
              </div>
            )}

            {/* Behaviour Switch & Human Review Gate */}
            <div className="p-4 rounded-2xl bg-[#FAF8F3] border border-[#1C1917]/25 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-extrabold text-[#1C1917]">Behaviour &amp; Human Review</span>
                  <InfoTip
                    label="About Behaviour & Review"
                    text="Choose whether to preserve legacy C truncation/rounding quirks or fix intentionally. Editing Python breaks the Ed25519 seal until you Rerun & Re-Seal."
                  />
                  <span className="stamp text-[9px] font-bold px-2 py-0.5 rounded bg-[#EAE4D7] text-[#1C1917] border-[#1C1917]/40">
                    {reviewState.replace('_', ' ')}
                  </span>
                </div>
                <div className="inline-flex p-0.5 rounded-lg bg-[#EAE4D7] border border-[#1C1917]/30 text-[10px] font-bold">
                  <button
                    onClick={() => setBehaviourMode('preserve')}
                    className={`px-2 py-1 rounded whitespace-nowrap ${behaviourMode === 'preserve' ? 'bg-[#FAF8F3] text-[#1C1917]' : 'text-[#57534E]'}`}
                  >
                    Preserve legacy quirk
                  </button>
                  <button
                    onClick={() => setBehaviourMode('intentional')}
                    className={`px-2 py-1 rounded whitespace-nowrap ${behaviourMode === 'intentional' ? 'bg-[#FEF3C7] text-[#92400E]' : 'text-[#57534E]'}`}
                  >
                    Fix intentionally
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => handleReviewDecision('accepted')}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#2E6F4E] text-white text-xs font-bold whitespace-nowrap"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> Accept
                </button>
                <button
                  onClick={() => handleReviewDecision('edited')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FAF8F3] border border-[#1C1917]/40 text-[#1C1917] text-xs font-bold whitespace-nowrap"
                >
                  <Pencil className="w-3.5 h-3.5" /> Save Edit
                </button>

                <input
                  type="text"
                  value={reviewerNote}
                  onChange={(e) => setReviewerNote(e.target.value)}
                  placeholder="Reviewer note for HUMAN-APPROVED DELTA..."
                  className="flex-1 min-w-[180px] px-2.5 py-1.5 rounded-lg bg-white border border-[#1C1917]/30 text-xs"
                />

                <button
                  onClick={handleRerunAndReseal}
                  disabled={resealLoading || moduleData?.status === 'MANUAL_STUB_REQUIRED'}
                  title="Re-runs 50-case gcc oracle locally and issues HUMAN-APPROVED DELTA seal (zero Gemini calls)"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#1C1917] text-[#FAF8F3] text-xs font-bold whitespace-nowrap disabled:opacity-40"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-[#2E6F4E]" />
                  {resealLoading ? 'Re-Sealing...' : 'Rerun & Re-Seal'}
                </button>

                {/* De-emphasized destructive action with explicit confirmation */}
                <div className="ml-auto">
                  {!confirmReject ? (
                    <button
                      onClick={() => setConfirmReject(true)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[#57534E] hover:text-[#A63A32] hover:bg-[#FEE2E2]/50 text-[11px] font-medium whitespace-nowrap"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Reject translation
                    </button>
                  ) : (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        onClick={() => handleReviewDecision('rejected')}
                        className="px-2.5 py-1 rounded-lg bg-[#A63A32] text-white text-[11px] font-bold whitespace-nowrap"
                      >
                        Confirm Reject
                      </button>
                      <button
                        onClick={() => setConfirmReject(false)}
                        className="px-2 py-1 rounded-lg bg-[#EAE4D7] text-[#1C1917] text-[11px]"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="text-[11px] text-[#57534E]">
                Re-Seal runs locally via <code className="font-mono">gcc</code> (zero Gemini calls) and records a <code className="font-mono">HUMAN-APPROVED DELTA</code>.
              </div>

              {toastMsg && (
                <div className="p-2 rounded-lg bg-[#D1FAE5] text-[#065F46] text-xs font-mono font-bold">
                  {toastMsg}
                </div>
              )}

              {proofResult && (
                <div className={`p-2 rounded-lg border font-mono text-[11px] font-bold ${proofResult.valid ? 'bg-[#D1FAE5] border-[#065F46] text-[#065F46]' : 'bg-[#FEE2E2] border-[#991B1B] text-[#991B1B]'}`}>
                  {proofResult.reason}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Mochi, Money Impact Meter, Judge's Challenge Box, Report (4 cols) */}
          <aside className="lg:col-span-4 flex flex-col gap-3.5">
            <MochiCompanion state={mochi.state} captionOverride={mochi.caption} compact />

            {/* Money Impact Meter (1,000 synthetic records) */}
            {moneyImpact && moneyImpact.total_records > 0 && (
              <div className="p-4 rounded-2xl bg-[#FAF8F3] border border-[#1C1917]/25 tabular-nums">
                <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#92400E] flex items-center justify-between">
                  <span className="inline-flex items-center gap-1">
                    <IndianRupee className="w-3.5 h-3.5" /> Money Impact Meter ({moneyImpact.total_records.toLocaleString()} records)
                  </span>
                  <InfoTip
                    label="About Money Impact Meter"
                    text="Executes 1-shot Raw Gemini Python vs. VeriModern Python on 1,000 synthetic payroll records to quantify real rupee (₹) drift prevented."
                  />
                </div>
                <div className="mt-2 flex items-baseline justify-between">
                  <span className="text-2xl font-mono font-extrabold text-[#A63A32]">
                    ₹{moneyImpact.total_discrepancy_inr.toLocaleString('en-IN')}
                  </span>
                  <span className="text-xs font-mono font-bold text-[#57534E]">
                    {moneyImpact.affected_employees} employees affected
                  </span>
                </div>
                <div className="text-[11px] text-[#57534E] mt-1">
                  Discrepancy prevented vs. 1-shot Raw Gemini Python.
                </div>
              </div>
            )}

            {/* Judge's Challenge Box (Steppers + Format Placeholders + Ctrl/Cmd+Enter) */}
            <div className="p-4 rounded-2xl bg-[#FAF8F3] border border-[#1C1917]/25">
              <div className="flex items-center justify-between mb-2">
                <div className="text-xs font-extrabold text-[#1C1917]">Judge&apos;s Challenge Box</div>
                <InfoTip
                  label="About Judge Challenge Box"
                  text="Compiles and executes your custom numbers locally via gcc vs. Python 3 (15s timeout, zero Gemini calls)."
                />
              </div>
              {activeParams.length === 0 ? (
                <p className="text-[11px] text-[#57534E]">Quarantined — not runnable.</p>
              ) : (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {activeParams.map((p) => {
                      const step = p.c_type === 'double' || p.c_type === 'float' ? 100 : 1
                      return (
                        <label key={p.name} className="text-[10px] font-mono text-[#57534E] flex flex-col gap-1">
                          <span>{p.name} ({p.c_type})</span>
                          <div className="flex items-center rounded-lg border border-[#1C1917]/40 bg-white overflow-hidden">
                            <button
                              type="button"
                              aria-label={`Decrease ${p.name}`}
                              onClick={() => setCustomInputs((prev) => ({ ...prev, [p.name]: Number(prev[p.name] || 0) - step }))}
                              className="px-2 py-1.5 bg-[#EAE4D7] hover:bg-[#F3EFE6] text-[#1C1917]"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <input
                              type="number"
                              placeholder={`e.g. ${p.name === 'adj' ? '-7' : '35000'} (${p.c_type})`}
                              value={customInputs[p.name] ?? ''}
                              onChange={(e) => setCustomInputs((prev) => ({ ...prev, [p.name]: e.target.value }))}
                              className="w-full min-w-0 px-2 py-1.5 text-center text-xs font-mono text-[#1C1917] focus:outline-none"
                            />
                            <button
                              type="button"
                              aria-label={`Increase ${p.name}`}
                              onClick={() => setCustomInputs((prev) => ({ ...prev, [p.name]: Number(prev[p.name] || 0) + step }))}
                              className="px-2 py-1.5 bg-[#EAE4D7] hover:bg-[#F3EFE6] text-[#1C1917]"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        </label>
                      )
                    })}
                  </div>
                  <button
                    onClick={handleRunCustom}
                    disabled={customLoading}
                    className="w-full flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#2E6F4E] hover:bg-[#24593E] text-white border border-[#1C1917] text-xs font-bold"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>{customLoading ? 'Running...' : 'Run C vs Python'}</span>
                    <kbd className="hidden sm:inline ml-1 px-1 py-0.2 rounded bg-white/15 text-[9px] font-mono">⌘/Ctrl+↵</kbd>
                  </button>
                  <div className="text-[10px] text-[#57534E]">
                    Runs compiled C vs. Python locally (zero Gemini calls).
                  </div>
                </div>
              )}
              {customError && <p className="mt-2 text-[11px] text-[#991B1B] font-semibold">{customError}</p>}
              {customResult && (
                customResult.status === 'SANDBOX_ERROR' ? (
                  <div className="mt-2 p-2 rounded bg-[#FEE2E2] border border-[#991B1B] text-[10px] font-mono text-[#991B1B]">
                    {customResult.error}
                  </div>
                ) : (
                  <div className="mt-2 p-2.5 rounded bg-[#EAE4D7] border border-[#1C1917] text-[11px] font-mono tabular-nums">
                    <div className="text-[#92400E] font-bold">C : {customResult.c_output}</div>
                    <div className="text-[#1E40AF] font-bold">Py: {customResult.python_output}</div>
                    <div className={customResult.matched ? 'text-[#065F46] font-extrabold' : 'text-[#991B1B] font-extrabold'}>
                      {customResult.matched ? 'MATCH' : 'MISMATCH'} · {customResult.latency_ms} ms
                    </div>
                  </div>
                )
              )}
            </div>

            {/* Plain-English Change & Trust Report */}
            <button
              onClick={handleOpenChangeReport}
              disabled={!moduleData}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#EAE4D7] hover:bg-[#FAF8F3] border-[1.5px] border-[#1C1917] shadow-tactile-sm text-xs font-bold text-[#1C1917]"
            >
              <FileDown className="w-4 h-4 text-[#1D4ED8]" />
              Plain-English Change &amp; Trust Report
            </button>
          </aside>
        </div>

        {/* DEV MODE ONLY: Full Technical Inspector Deck */}
        {studioMode === 'dev' && (
          <DevInspectorPanel
            moduleData={moduleData}
            sealBroken={sealBroken}
            proofResult={proofResult}
            deltaHistory={deltaHistory}
            onVerifyProof={() => handleVerifyProof(false)}
            onTamperTest={() => handleVerifyProof(true)}
            onSimulate429={handleSimulate429}
            sim429Loading={sim429Loading}
            sim429Result={sim429Result}
          />
        )}
      </main>

      {/* Change & Trust Report Modal (Markdown download + Printable PDF) */}
      {reportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1917]/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-2xl bg-[#FAF8F3] border-2 border-[#1C1917] shadow-tactile-lg overflow-hidden">
            <div className="px-5 py-3 bg-[#EAE4D7] border-b-[1.5px] border-[#1C1917] flex items-center justify-between gap-2">
              <strong className="text-sm text-[#1C1917]">Plain-English Change &amp; Trust Report</strong>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    const blob = new Blob([reportModal.markdown], { type: 'text/markdown' })
                    const url = URL.createObjectURL(blob)
                    const a = document.createElement('a')
                    a.href = url
                    a.download = reportModal.filename_md
                    a.click()
                    URL.revokeObjectURL(url)
                  }}
                  className="px-2.5 py-1 rounded bg-[#1D4ED8] text-white text-xs font-bold"
                >
                  Download .md
                </button>
                <button
                  onClick={() => {
                    const w = window.open('', '_blank')
                    if (w) {
                      w.document.write(reportModal.html)
                      w.document.close()
                    }
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#1C1917] text-[#FAF8F3] text-xs font-bold"
                >
                  <Printer className="w-3.5 h-3.5" /> Print / PDF
                </button>
                <button onClick={() => setReportModal(null)} className="p-1 rounded border border-[#1C1917]">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <pre className="flex-1 overflow-auto p-5 text-xs font-mono leading-relaxed whitespace-pre-wrap text-[#1C1917]">
              {reportModal.markdown}
            </pre>
          </div>
        </div>
      )}
      <GitHubRepoModal
        open={showRepoModal}
        onClose={() => setShowRepoModal(false)}
        studioMode={studioMode}
        onInspectRepoFile={(f) => {
          const fname = f.path
          setUploadedSamples((prev) => ({ ...prev, [fname]: f.c_code }))
          setSelectedSample(fname)
          setError('')
          setProofResult(null)
          setSealBroken(false)
          setReviewerNote('')
          setModuleData({
            source: 'github_repo_import',
            module: fname,
            status: f.status,
            c_code: f.c_code,
            original_c_code: f.c_code,
            python_code: f.python_code,
            scrubbed_secrets: f.scrubbed_secrets || [],
            line_map: [],
            pass_count: f.pass_count || 0,
            total_tests: f.total_tests || 0,
            gcov_pct: f.gcov_pct || 0,
            repair_attempts: 0,
            functions: [{ name: fname, status: f.status, parameters: [] }],
            manifest: null,
            verdict_counts:
              f.status === 'MANUAL_STUB_REQUIRED'
                ? { MATCH: 0, MISMATCH: 0, NO_RELIABLE_ANSWER: 0, NOT_TESTED: 1 }
                : { MATCH: 0, MISMATCH: 0, NO_RELIABLE_ANSWER: 0, NOT_TESTED: 1 },
          })
          setPythonDraft(f.python_code || '')
        }}
      />
    </div>
  )
}

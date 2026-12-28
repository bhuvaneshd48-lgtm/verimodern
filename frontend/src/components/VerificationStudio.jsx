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
  Sparkles,
} from 'lucide-react'
import {
  SAMPLE_NAMES,
  analyzeModule,
  computeMoneyImpact,
  downloadAuditBundle,
  fetchChangeReport,
  optimizeAndVerify,
  rerunAndReseal,
  runCustomInput,
  submitReviewDecision,
  verifyManifest,
} from '../api.js'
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
  const [optimizeLoading, setOptimizeLoading] = useState(false)
  const [bundleLoading, setBundleLoading] = useState(false)
  const [reportModal, setReportModal] = useState(null)
  const [sim429Loading, setSim429Loading] = useState(false)
  const [sim429Result, setSim429Result] = useState(null)
  const [confirmReject, setConfirmReject] = useState(false)
  const [toastMsg, setToastMsg] = useState('')
  const [showRepoModal, setShowRepoModal] = useState(false)
  const [sideTab, setSideTab] = useState('overview') // 'overview' | 'playground' | 'trust'
  const [testCount, setTestCount] = useState(2000) // 50 | 500 | 2000

  const cEditorRef = useRef(null)
  const cMonacoRef = useRef(null)
  const cDecorationsRef = useRef([])
  const pyEditorRef = useRef(null)
  const pyMonacoRef = useRef(null)
  const pyDecorationsRef = useRef([])
  const lineMapRef = useRef([])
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

  const loadSample = async (name, cCode = null, fixtureMode = useFixture, countOverride = testCount) => {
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
      const data = await analyzeModule({
        moduleName: name,
        cCode,
        useFixture: fixtureMode,
        testCount: countOverride,
      })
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
  lineMapRef.current = moduleData?.line_map || activeFn?.line_map || []
  const verdicts = moduleData?.verdict_counts || {
    MATCH: moduleData?.pass_count ?? 0,
    MISMATCH: Math.max(0, (moduleData?.total_tests ?? 0) - (moduleData?.pass_count ?? 0)),
    NO_RELIABLE_ANSWER: (moduleData?.ub_findings || []).length,
    NOT_TESTED: moduleData?.status === 'MANUAL_STUB_REQUIRED' ? 1 : 0,
  }

  const highlightMappingPair = (entry, source) => {
    if (!entry) return
    setSelectedMapEntry(entry)
    if (cEditorRef.current && cMonacoRef.current && entry.c_lines?.length === 2) {
      const [cStart, cEnd] = entry.c_lines
      cDecorationsRef.current = cEditorRef.current.deltaDecorations(cDecorationsRef.current, [
        {
          range: new cMonacoRef.current.Range(cStart, 1, cEnd, 1),
          options: { isWholeLine: true, className: 'monaco-line-highlight-amber' },
        },
      ])
      if (source === 'py') cEditorRef.current.revealLineInCenter(cStart)
    }
    if (pyEditorRef.current && pyMonacoRef.current && entry.py_lines?.length === 2) {
      const [pStart, pEnd] = entry.py_lines
      pyDecorationsRef.current = pyEditorRef.current.deltaDecorations(pyDecorationsRef.current, [
        {
          range: new pyMonacoRef.current.Range(pStart, 1, pEnd, 1),
          options: { isWholeLine: true, className: 'monaco-line-highlight' },
        },
      ])
      if (source === 'c') pyEditorRef.current.revealLineInCenter(pStart)
    }
  }

  const handleCLineClick = (cLine) => {
    const map = lineMapRef.current || []
    const entry = map.find((m) => cLine >= m.c_lines[0] && cLine <= m.c_lines[1])
    if (entry) highlightMappingPair(entry, 'c')
  }

  const handlePyLineClick = (pyLine) => {
    const map = lineMapRef.current || []
    const entry = map.find((m) => pyLine >= m.py_lines[0] && pyLine <= m.py_lines[1])
    if (entry) highlightMappingPair(entry, 'py')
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
        test_count: testCount,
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

  const handleOptimizeAndVerify = async () => {
    if (!moduleData || !activeFn) return
    setOptimizeLoading(true)
    setError('')
    try {
      const res = await optimizeAndVerify({
        module_name: moduleData.module,
        function_name: activeFn.name,
        c_code: moduleData.original_c_code || moduleData.c_code,
        python_code: pythonDraft,
        use_gemini: liveGemini,
        test_count: testCount,
      })
      const optCode = res.optimized_python_code || pythonDraft
      setPythonDraft(optCode)
      setSealBroken(res.status === 'OPTIMIZATION_MISMATCH')
      setModuleData((prev) =>
        prev
          ? {
              ...prev,
              status: res.status || prev.status,
              python_code: optCode,
              manifest: res.manifest || prev.manifest,
              pass_count: res.sandbox_result?.pass_count ?? prev.pass_count,
              total_tests: res.sandbox_result?.total_tests ?? prev.total_tests,
              gcov_pct: res.sandbox_result?.gcov_pct ?? prev.gcov_pct,
              verdict_counts: res.verdict_counts || prev.verdict_counts,
            }
          : prev
      )
      const noteText = (res.optimization_notes || []).join(' ')
      setToastMsg(`Optimized & Re-Verified: ${noteText}`)
      setTimeout(() => setToastMsg(''), 5000)
      if (res.manifest) {
        setProofResult({
          valid: res.status !== 'OPTIMIZATION_MISMATCH',
          reason:
            res.status === 'OPTIMIZATION_MISMATCH'
              ? 'Optimization caused a differential mismatch — review before accepting.'
              : `Optimized Python re-verified (${res.sandbox_result?.pass_count ?? 0}/${res.sandbox_result?.total_tests ?? 0}) & sealed with Ed25519.`,
        })
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setOptimizeLoading(false)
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

  const allSamples = [...SAMPLE_NAMES, ...Object.keys(uploadedSamples)]
  const secrets = moduleData?.scrubbed_secrets || []

  return (
    <div className="min-h-screen flex flex-col bg-white text-zinc-900">
      {/* Minimal Top Bar */}
      <header className="h-14 px-4 md:px-6 border-b border-zinc-200 bg-white flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            onClick={onBackToLanding}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 text-xs font-semibold text-zinc-700 whitespace-nowrap transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Overview</span>
          </button>

          <select
            value={selectedSample}
            onChange={(e) => setSelectedSample(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg bg-white border border-zinc-200 font-mono text-xs font-bold text-zinc-900 max-w-[200px]"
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
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-zinc-50 border border-dashed border-zinc-300 text-xs font-semibold text-zinc-700 whitespace-nowrap transition"
          >
            <Upload className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Upload .c</span>
          </button>

          <button
            onClick={() => setShowRepoModal(true)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 text-xs font-semibold text-zinc-700 whitespace-nowrap transition"
          >
            <FolderGit2 className="w-3.5 h-3.5 text-blue-600" />
            <span className="hidden lg:inline">Import GitHub Repo</span>
          </button>
        </div>

        {/* Center Segmented Toggle: User Mode | Dev Mode */}
        <div className="inline-flex items-center p-0.5 rounded-lg bg-zinc-100 border border-zinc-200 shrink-0">
          <button
            onClick={() => switchMode('user')}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-bold whitespace-nowrap transition ${
              studioMode === 'user' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-900'
            }`}
          >
            <User className="w-3.5 h-3.5 text-blue-600" />
            User Mode
          </button>
          <button
            onClick={() => switchMode('dev')}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-bold whitespace-nowrap transition ${
              studioMode === 'dev' ? 'bg-zinc-900 text-white shadow-sm' : 'text-zinc-500 hover:text-zinc-900'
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
            className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-mono font-bold whitespace-nowrap transition ${
              liveGemini
                ? 'bg-blue-50 border-blue-200 text-blue-700'
                : 'bg-zinc-50 border-zinc-200 text-zinc-600'
            }`}
          >
            {liveGemini ? 'AI: ON (Live)' : 'AI: OFF (0 tokens)'}
          </button>

          <button
            onClick={handleDownloadAuditBundle}
            disabled={bundleLoading || !moduleData}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold whitespace-nowrap disabled:opacity-50 transition"
          >
            <Archive className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{bundleLoading ? 'Bundling...' : 'Export Audit Bundle (.zip)'}</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 md:px-6 py-4 flex flex-col gap-4">
        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            {error}
          </div>
        )}

        {/* Dynamic Secret-Scrubbed Badge */}
        {secrets.length > 0 && (
          <div className="px-3.5 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-zinc-700 text-xs font-mono flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2">
              <Lock className="w-4 h-4 shrink-0 text-amber-600" />
              <span>
                <strong className="text-zinc-900">SECRET SCRUBBED LOCALLY ({moduleData?.module}):</strong>{' '}
                {secrets.map((s) => `${s.identifier} → ${s.placeholder}`).join(' · ')}
              </span>
            </span>
            <span className="hidden sm:inline text-[10px] uppercase text-zinc-500">Original C kept local</span>
          </div>
        )}

        {/* Core Proof Map + Right Executive Inspector */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Proof Map (8 cols) */}
          <div className="lg:col-span-8 flex flex-col gap-4">
            {loading ? (
              <div className="h-[380px] rounded-xl bg-zinc-50 border border-zinc-200 flex items-center justify-center gap-2 font-mono text-sm text-zinc-500">
                <RefreshCw className="w-4 h-4 animate-spin text-blue-600" />
                Running oracle verification on {selectedSample}...
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="rounded-xl border border-zinc-200 bg-white overflow-hidden">
                  <div className="px-3 py-2 text-[11px] font-mono font-bold text-zinc-700 bg-zinc-50 border-b border-zinc-200 flex justify-between">
                    <span>LEGACY C ({moduleData?.module})</span>
                    <span className="text-zinc-400 font-normal">click line → map Py</span>
                  </div>
                  <div className="h-[340px]">
                    <Editor
                      height="100%"
                      language="c"
                      theme="vs"
                      value={moduleData?.c_code || ''}
                      onMount={(editor, monaco) => {
                        cEditorRef.current = editor
                        cMonacoRef.current = monaco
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
                  className={`rounded-xl border bg-white overflow-hidden ${
                    sealBroken ? 'border-red-300' : 'border-zinc-200'
                  }`}
                >
                  <div className="px-3 py-2 text-[11px] font-mono font-bold border-b border-zinc-200 bg-zinc-50 text-zinc-700 flex justify-between items-center">
                    <span>
                      PYTHON 3{' '}
                      {moduleData?.status === 'MANUAL_STUB_REQUIRED'
                        ? '(QUARANTINED)'
                        : sealBroken
                          ? '(SEAL BROKEN)'
                          : '(EDITABLE)'}
                    </span>
                    <span
                      className={`text-[10px] font-semibold ${
                        moduleData?.status === 'MANUAL_STUB_REQUIRED'
                          ? 'text-zinc-500'
                          : sealBroken
                            ? 'text-red-600'
                            : moduleData?.manifest?.signature?.signature_b64
                              ? 'text-emerald-700'
                              : 'text-amber-700'
                      }`}
                    >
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
                        editor.onMouseDown((e) => {
                          if (e.target?.position?.lineNumber) {
                            handlePyLineClick(e.target.position.lineNumber)
                          }
                        })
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
              <div className="px-3.5 py-2.5 rounded-xl bg-blue-50 border border-blue-200 text-xs font-mono text-blue-800">
                <strong>C L{selectedMapEntry.c_lines[0]}–{selectedMapEntry.c_lines[1]} → Py L{selectedMapEntry.py_lines[0]}–{selectedMapEntry.py_lines[1]}</strong>
                {' · '}
                {selectedMapEntry.verdict || 'MATCH'} — {selectedMapEntry.note || 'Mapped line pair.'}
              </div>
            )}

            {/* Behaviour Switch & Human Review Gate */}
            <div className="p-4 rounded-xl bg-white border border-zinc-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-extrabold text-zinc-900">Behaviour &amp; Human Review</span>
                  <InfoTip
                    label="About Behaviour & Review"
                    text="Choose whether to preserve legacy C truncation/rounding quirks or fix intentionally. Editing Python breaks the Ed25519 seal until you Rerun & Re-Seal."
                  />
                  <span className="stamp text-[9px] font-bold px-2 py-0.5 rounded bg-zinc-100 text-zinc-700 border-zinc-200">
                    {reviewState.replace('_', ' ')}
                  </span>
                </div>
                <div className="inline-flex p-0.5 rounded-lg bg-zinc-100 border border-zinc-200 text-[10px] font-bold">
                  <button
                    onClick={() => setBehaviourMode('preserve')}
                    className={`px-2 py-1 rounded whitespace-nowrap ${behaviourMode === 'preserve' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500'}`}
                  >
                    Preserve legacy quirk
                  </button>
                  <button
                    onClick={() => setBehaviourMode('intentional')}
                    className={`px-2 py-1 rounded whitespace-nowrap ${behaviourMode === 'intentional' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500'}`}
                  >
                    Fix intentionally
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => handleReviewDecision('accepted')}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold whitespace-nowrap"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> Accept
                </button>
                <button
                  onClick={() => handleReviewDecision('edited')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-zinc-200 hover:bg-zinc-50 text-zinc-800 text-xs font-bold whitespace-nowrap"
                >
                  <Pencil className="w-3.5 h-3.5" /> Save Edit
                </button>

                <input
                  type="text"
                  value={reviewerNote}
                  onChange={(e) => setReviewerNote(e.target.value)}
                  placeholder="Reviewer note for HUMAN-APPROVED DELTA..."
                  className="flex-1 min-w-[180px] px-2.5 py-1.5 rounded-lg bg-white border border-zinc-200 text-xs"
                />

                <button
                  onClick={handleRerunAndReseal}
                  disabled={resealLoading || moduleData?.status === 'MANUAL_STUB_REQUIRED'}
                  title="Re-runs 50-case gcc oracle locally and issues HUMAN-APPROVED DELTA seal (zero Gemini calls)"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold whitespace-nowrap disabled:opacity-40"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {resealLoading ? 'Re-Sealing...' : 'Rerun & Re-Seal'}
                </button>

                {/* De-emphasized destructive action with explicit confirmation */}
                <div className="ml-auto">
                  {!confirmReject ? (
                    <button
                      onClick={() => setConfirmReject(true)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-zinc-500 hover:text-red-600 hover:bg-red-50 text-[11px] font-medium whitespace-nowrap"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Reject translation
                    </button>
                  ) : (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        onClick={() => handleReviewDecision('rejected')}
                        className="px-2.5 py-1 rounded-lg bg-red-600 text-white text-[11px] font-bold whitespace-nowrap"
                      >
                        Confirm Reject
                      </button>
                      <button
                        onClick={() => setConfirmReject(false)}
                        className="px-2 py-1 rounded-lg bg-zinc-100 text-zinc-700 text-[11px]"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="text-[11px] text-zinc-500">
                Re-Seal runs locally via <code className="font-mono">gcc</code> (zero Gemini calls) and records a <code className="font-mono">HUMAN-APPROVED DELTA</code>.
              </div>

              {toastMsg && (
                <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-mono font-bold">
                  {toastMsg}
                </div>
              )}

              {proofResult && (
                <div className={`p-2 rounded-lg border font-mono text-[11px] font-bold ${proofResult.valid ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-red-50 border-red-200 text-red-700'}`}>
                  {proofResult.reason}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Clean 3-Tab Side Panel (Overview | Playground | Trust Proof) */}
          <aside className="lg:col-span-4">
            <div className="rounded-xl bg-white border border-zinc-200 overflow-hidden">
              {/* Tab Bar */}
              <div className="grid grid-cols-3 border-b border-zinc-200 bg-zinc-50/70 text-xs font-semibold">
                {[
                  ['overview', 'Overview'],
                  ['playground', 'Playground'],
                  ['trust', 'Trust Proof'],
                ].map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setSideTab(id)}
                    className={`py-2.5 text-center border-b-2 transition whitespace-nowrap ${
                      sideTab === id
                        ? 'border-zinc-900 text-zinc-900 bg-white'
                        : 'border-transparent text-zinc-500 hover:text-zinc-800'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {/* Tab 1: Overview (Final Test Cases Passed, gcov %, Money Impact, Optimize & Re-Verify) */}
              {sideTab === 'overview' && (() => {
                const total = moduleData?.total_tests ?? 0
                const passed = moduleData?.pass_count ?? 0
                const passPct = total > 0 ? ((passed / total) * 100).toFixed(1) : '0.0'
                const gcovPct = Number(moduleData?.gcov_pct ?? 0).toFixed(1)
                const isStub = moduleData?.status === 'MANUAL_STUB_REQUIRED'
                return (
                  <div className="p-4 space-y-4 tabular-nums">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-xs font-bold text-zinc-900">Verification Summary</div>
                        <span className="text-[10px] font-mono text-zinc-400">batch oracle</span>
                      </div>
                      <p className="text-[11px] text-zinc-500 mt-0.5">
                        Differential test parity and C branch coverage for <code className="font-mono">{moduleData?.module}</code>.
                      </p>
                    </div>

                    {/* Test Depth Selector (50 | 500 | 2,000) */}
                    <div>
                      <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-zinc-500 mb-1.5">
                        Test Depth
                      </div>
                      <div className="grid grid-cols-3 gap-1 p-0.5 rounded-lg bg-zinc-100 border border-zinc-200 text-[11px] font-mono">
                        {[
                          [50, 'Quick (50)'],
                          [500, 'Std (500)'],
                          [2000, 'Deep (2,000)'],
                        ].map(([cnt, label]) => (
                          <button
                            key={cnt}
                            type="button"
                            onClick={() => {
                              setTestCount(cnt)
                              loadSample(selectedSample, uploadedSamples[selectedSample] || null, useFixture, cnt)
                            }}
                            className={`py-1 rounded-md font-bold transition whitespace-nowrap ${
                              testCount === cnt
                                ? 'bg-white text-zinc-900 shadow-sm'
                                : 'text-zinc-500 hover:text-zinc-900'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200 space-y-3">
                      <div>
                        <div className="flex items-center justify-between text-[11px] font-mono mb-1">
                          <span className="font-bold text-zinc-600">FINAL TEST CASES PASSED</span>
                          <span className="font-extrabold text-zinc-900">
                            {isStub
                              ? '0/0 (Quarantined)'
                              : `${passed}/${total} (${passPct}%)${
                                  (moduleData?.ub_flagged ?? verdicts.NO_RELIABLE_ANSWER ?? 0) > 0
                                    ? ` · ${moduleData?.ub_flagged ?? verdicts.NO_RELIABLE_ANSWER} UB flagged`
                                    : ''
                                }`}
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-zinc-200 overflow-hidden">
                          <div
                            className={`h-full transition-all duration-300 ${isStub ? 'bg-zinc-300' : 'bg-emerald-600'}`}
                            style={{ width: isStub ? '0%' : `${passPct}%` }}
                          />
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between text-[11px] font-mono mb-1">
                          <span className="font-bold text-zinc-600">CODE PATHS TESTED (gcov)</span>
                          <span className="font-extrabold text-zinc-900">
                            {isStub ? '0.0% (Not Executed)' : `${gcovPct}%`}
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-zinc-200 overflow-hidden">
                          <div
                            className={`h-full transition-all duration-300 ${isStub ? 'bg-zinc-300' : 'bg-blue-600'}`}
                            style={{ width: isStub ? '0%' : `${gcovPct}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    {moneyImpact && moneyImpact.total_records > 0 && (
                      <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200">
                        <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-zinc-500 flex items-center justify-between">
                          <span className="inline-flex items-center gap-1">
                            <IndianRupee className="w-3.5 h-3.5 text-zinc-700" /> Money Impact ({moneyImpact.total_records.toLocaleString()} records)
                          </span>
                          <InfoTip
                            label="About Money Impact Meter"
                            text="Executes 1-shot Raw Gemini Python vs. VeriModern Python on 1,000 synthetic payroll records to quantify real rupee (₹) drift prevented."
                          />
                        </div>
                        <div className="mt-1.5 flex items-baseline justify-between">
                          <span className="text-xl font-mono font-extrabold text-zinc-900">
                            ₹{moneyImpact.total_discrepancy_inr.toLocaleString('en-IN')}
                          </span>
                          <span className="text-[11px] font-mono font-semibold text-zinc-500">
                            {moneyImpact.affected_employees} affected
                          </span>
                        </div>
                      </div>
                    )}

                    <button
                      onClick={handleOptimizeAndVerify}
                      disabled={optimizeLoading || isStub || !moduleData}
                      title="Optimizes Python 3 code while preserving C semantics, then re-runs 50-case gcc oracle & re-seals"
                      className="w-full flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold whitespace-nowrap disabled:opacity-40 transition"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-blue-400" />
                      {optimizeLoading ? 'Optimizing & Verifying...' : 'Optimize & Re-Verify'}
                    </button>
                  </div>
                )
              })()}

              {/* Tab 2: Playground (Try Custom Inputs — matching clean minimal layout) */}
              {sideTab === 'playground' && (
                <div className="p-4 space-y-3.5">
                  <div>
                    <div className="flex items-center justify-between">
                      <div className="text-xs font-bold text-zinc-900">Try Custom Inputs</div>
                      <InfoTip
                        label="About Try Custom Inputs"
                        text="Compiles and executes your custom numbers locally via gcc vs. Python 3 (15s timeout, zero Gemini calls)."
                      />
                    </div>
                    <p className="text-[11px] text-zinc-500 mt-1 leading-relaxed">
                      Run your own values through both Original C and Modernized Python to confirm they return the same result.
                    </p>
                  </div>

                  {activeParams.length === 0 ? (
                    <div className="p-3 rounded-lg border border-dashed border-zinc-200 text-center text-[11px] text-zinc-500">
                      Quarantined — not runnable.
                    </div>
                  ) : (
                    <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200 space-y-3">
                      <div className="font-mono text-[11px] text-zinc-500 pb-2 border-b border-zinc-200 truncate">
                        {activeFn?.name || 'fn'}({activeParams.map((p) => p.name).join(', ')})
                      </div>

                      <div className="space-y-2.5">
                        {activeParams.map((p) => (
                          <div key={p.name} className="space-y-1">
                            <div className="flex items-center justify-between text-[11px] font-mono">
                              <span className="font-semibold text-zinc-800">{p.name}</span>
                              <span className="text-zinc-400">{p.c_type}</span>
                            </div>
                            <input
                              type="number"
                              placeholder={`e.g. ${p.name === 'adj' ? '-7' : '35000'}`}
                              value={customInputs[p.name] ?? ''}
                              onChange={(e) => setCustomInputs((prev) => ({ ...prev, [p.name]: e.target.value }))}
                              className="w-full px-3 py-2 rounded-lg bg-white border border-zinc-200 text-xs font-mono text-zinc-900 focus:outline-none focus:border-zinc-400"
                            />
                          </div>
                        ))}
                      </div>

                      <button
                        onClick={handleRunCustom}
                        disabled={customLoading}
                        className="w-full flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold transition"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>{customLoading ? 'Running...' : 'Run C vs Python'}</span>
                      </button>
                    </div>
                  )}

                  {customError && <p className="text-[11px] text-red-600 font-semibold">{customError}</p>}

                  {customResult ? (
                    customResult.status === 'SANDBOX_ERROR' ? (
                      <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-[11px] font-mono text-red-700">
                        {customResult.error}
                      </div>
                    ) : (
                      <div className="p-3 rounded-lg bg-zinc-50 border border-zinc-200 text-[11px] font-mono tabular-nums space-y-0.5">
                        <div className="text-zinc-700 font-bold">C : {customResult.c_output}</div>
                        <div className="text-blue-700 font-bold">Py: {customResult.python_output}</div>
                        <div className={customResult.matched ? 'text-emerald-700 font-extrabold pt-1' : 'text-red-600 font-extrabold pt-1'}>
                          {customResult.matched ? 'MATCH' : 'MISMATCH'} · {customResult.latency_ms} ms
                        </div>
                      </div>
                    )
                  ) : (
                    <div className="p-3 rounded-lg border border-dashed border-zinc-200 text-center text-[11px] text-zinc-400">
                      Enter any values above and click Run C vs Python to compare outputs live.
                    </div>
                  )}
                </div>
              )}

              {/* Tab 3: Trust Proof (Ed25519 Seal + Plain-English Report) */}
              {sideTab === 'trust' && (
                <div className="p-4 space-y-3.5">
                  <div>
                    <div className="text-xs font-bold text-zinc-900">Cryptographic &amp; Audit Proof</div>
                    <p className="text-[11px] text-zinc-500 mt-1 leading-relaxed">
                      Ed25519 proves integrity of this exact code, inputs, and test log since verification.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200 space-y-2 text-[11px] font-mono">
                    <div className="flex items-center justify-between">
                      <span className="text-zinc-500">Seal Status</span>
                      <span
                        className={`font-bold ${
                          moduleData?.status === 'MANUAL_STUB_REQUIRED'
                            ? 'text-zinc-600'
                            : sealBroken
                              ? 'text-red-600'
                              : moduleData?.manifest?.signature?.signature_b64
                                ? 'text-emerald-700'
                                : 'text-amber-700'
                        }`}
                      >
                        {moduleData?.status === 'MANUAL_STUB_REQUIRED'
                          ? 'NOT TESTED'
                          : sealBroken
                            ? 'SEAL BROKEN'
                            : moduleData?.manifest?.signature?.signature_b64
                              ? 'Ed25519 SEALED'
                              : 'UNSEALED'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-zinc-500">Human Review</span>
                      <span className="font-bold text-zinc-900 uppercase">{reviewState.replace('_', ' ')}</span>
                    </div>
                  </div>

                  <button
                    onClick={handleOpenChangeReport}
                    disabled={!moduleData}
                    className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold transition"
                  >
                    <FileDown className="w-4 h-4 text-blue-400" />
                    Plain-English Change &amp; Trust Report
                  </button>

                  <button
                    onClick={handleDownloadAuditBundle}
                    disabled={bundleLoading || !moduleData}
                    className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-white hover:bg-zinc-50 border border-zinc-200 text-xs font-bold text-zinc-800 transition"
                  >
                    <Archive className="w-3.5 h-3.5 text-blue-600" />
                    {bundleLoading ? 'Bundling...' : 'Export Audit Bundle (.zip)'}
                  </button>
                </div>
              )}
            </div>
          </aside>
        </div>

        {/* DEV MODE ONLY: Full Technical Inspector Deck */}
        {studioMode === 'dev' && (
          <DevInspectorPanel
            moduleData={moduleData}
            verdicts={verdicts}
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/40 backdrop-blur-sm p-4">
          <div className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-2xl bg-white border border-zinc-200 shadow-xl overflow-hidden">
            <div className="px-5 py-3 bg-zinc-50 border-b border-zinc-200 flex items-center justify-between gap-2">
              <strong className="text-sm text-zinc-900">Plain-English Change &amp; Trust Report</strong>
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
                  className="px-2.5 py-1 rounded-lg bg-blue-600 text-white text-xs font-bold"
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
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-900 text-white text-xs font-bold"
                >
                  <Printer className="w-3.5 h-3.5" /> Print / PDF
                </button>
                <button onClick={() => setReportModal(null)} className="p-1 rounded-lg border border-zinc-200 text-zinc-600">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <pre className="flex-1 overflow-auto p-5 text-xs font-mono leading-relaxed whitespace-pre-wrap text-zinc-800">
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

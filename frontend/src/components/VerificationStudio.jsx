import React, { useEffect, useRef, useState } from 'react'
import Editor from '@monaco-editor/react'
import anime from 'animejs'
import {
  ArrowLeft,
  ShieldAlert,
  ShieldCheck,
  FileCode2,
  Play,
  Download,
  Upload,
  Lock,
  AlertTriangle,
  RefreshCw,
  FolderGit2,
  GitBranch,
  Terminal,
  CreditCard,
  BarChart3,
  CheckCircle2,
  XCircle,
  Pencil,
  Info,
  FileDown,
  ListChecks,
  Sparkles,
  ChevronRight,
  ChevronLeft,
  X,
  Activity,
} from 'lucide-react'
import {
  SAMPLE_NAMES,
  analyzeModule,
  ingestRepo,
  isLiveBackendConfigured,
  runCustomInput,
  submitReviewDecision,
  verifyManifest,
} from '../api.js'
import MochiCompanion from './MochiCompanion.jsx'
import DevWorkflowDrawer from './DevWorkflowDrawer.jsx'
import BaselineMetricsDrawer from './BaselineMetricsDrawer.jsx'
import { PricingModal } from './PricingPlans.jsx'

const STATUS_STAMP = {
  Verified: 'bg-[#D1FAE5] text-[#065F46] border-[#065F46]',
  'Auto-Fixed': 'bg-[#FEF3C7] text-[#92400E] border-[#92400E]',
  'Manual Stub Required': 'bg-[#EDE9FE] text-[#5B21B6] border-[#5B21B6]',
  'Needs Review': 'bg-[#FEE2E2] text-[#991B1B] border-[#991B1B]',
}

function getDefaultParams(moduleData, activeFn) {
  if (activeFn?.parameters?.length) return activeFn.parameters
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

function buildPreventionSummary(moduleData) {
  if (!moduleData) return null
  const mod = moduleData.module
  if (mod === 'payroll_tax.c') {
    return {
      normal: "Naive AI writes round(raw_tax + surcharge) and sends DUMMY_API_KEY straight to the external LLM. Python syntax looks fine and ships silently.",
      prevented: "Blocked DUMMY_API_KEY leak locally AND caught silent off-by-one rupee drift on gross_salary=100005.0, regime_code=1 (Py 2500.0 vs C 2501.0).",
      correction: "Scrubbed secret to __REDACTED_SECRET_1__ before Gemini. Auto-repaired round() → math.floor((raw_tax + surcharge) + 0.5). Result: 50/50 MATCH.",
      beforeCode: "return float(round(raw_tax + surcharge))",
      afterCode: "return float(math.floor((raw_tax + surcharge) + 0.5))",
    }
  }
  if (mod === 'ledger_modulo.c') {
    return {
      normal: "Naive AI translates C / and % directly to Python // and %. On positive numbers it looks right, so basic manual checks miss the bug.",
      prevented: "Caught negative-input ledger drift on delta_amount=-7, num_buckets=3 (Python produced -98 instead of C's -70).",
      correction: "Surgical repair swapped floor division & positive modulo for C truncating int(a / b) and signed int(math.fmod(a, b)). Result: 50/50 MATCH.",
      beforeCode: "q = delta_amount // num_buckets; r = delta_amount % num_buckets",
      afterCode: "q = int(delta_amount / num_buckets); r = int(math.fmod(delta_amount, num_buckets))",
    }
  }
  if (mod === 'legacy_io_audit.c') {
    return {
      normal: "Naive AI hallucinates fake file/socket wrappers (open('audit.log'), socket.socket()) that silently corrupt logs or open network handles.",
      prevented: "Stopped execution BEFORE calling Gemini or compiling. Flagged fopen, fclose, and socket at the AST gate.",
      correction: "Quarantined as MANUAL STUB REQUIRED with explicit NotImplementedError placeholder for safe human-written adapters. Zero fake pass claims.",
      beforeCode: "fp = open('audit.log', 'a') # hallucinated unsafe I/O",
      afterCode: "raise NotImplementedError('MANUAL STUB REQUIRED')",
    }
  }
  if (mod === 'int32_overflow.c') {
    return {
      normal: "Naive AI translates C unsigned int sum directly to Python int addition (unbounded) and leaks HARDWARE_TOKEN to the LLM.",
      prevented: "Scrubbed HARDWARE_TOKEN locally AND caught overflow mismatch on (2147483640, 20): Python gave 2147483660 vs C's -2147483636.",
      correction: "Applied explicit 32-bit two's-complement wrap-around (& 0xFFFFFFFF + signed sign-extension). Result: 50/50 MATCH.",
      beforeCode: "return current_val + delta",
      afterCode: "total = ((ua + ub) & 0xFFFFFFFF); return total - 0x100000000 if total >= 0x80000000 else total",
    }
  }
  if (mod === 'bit_flags.c') {
    return {
      normal: "Naive AI writes raw_packet >> shift_amt, which performs signed arithmetic shift on negative packets instead of C uint32_t logical shift.",
      prevented: "Enforced unsigned 32-bit boundary checks on negative telemetry packets (e.g., raw_packet=-1, shift_amt=24 → 255).",
      correction: "Wrapped input with (& 0xFFFFFFFF) before right-shifting and masked output with (& 0xFF). Result: 50/50 MATCH.",
      beforeCode: "return (raw_packet >> shift_amt) & 0xFF",
      afterCode: "u = int(raw_packet) & 0xFFFFFFFF; return (u >> int(shift_amt)) & 0xFF",
    }
  }
  if (mod === 'compound_round.c') {
    return {
      normal: "Naive AI often substitutes round(interest), which silently diverges on exact .5 rupee boundaries due to banker's rounding.",
      prevented: "Verified 50/50 boundary inputs including fractional .5 interest amounts directly against compiled gcc.",
      correction: "Preserved C half-away-from-zero semantics with math.floor(interest + 0.5) on Pass@1. Result: VERIFIED 50/50.",
      beforeCode: "return float(round(interest))",
      afterCode: "return float(math.floor(interest + 0.5))",
    }
  }
  if (moduleData.counterexample) {
    return {
      normal: "Naive single-pass AI ships plausible-looking Python without executing the compiled C binary.",
      prevented: `Caught divergence on ${JSON.stringify(moduleData.counterexample.inputs)}: Py(P1)=${moduleData.counterexample.python_output_before_repair} vs C=${moduleData.counterexample.c_output}.`,
      correction: moduleData.counterexample.diagnosis || "Bounded repair loop updated Python translation to match C oracle.",
      beforeCode: String(moduleData.counterexample.python_output_before_repair || ''),
      afterCode: String(moduleData.counterexample.python_output_after_repair || ''),
    }
  }
  return null
}

function buildSampleCases(moduleData) {
  if (!moduleData) return []
  if (moduleData.module === 'payroll_tax.c') {
    return [
      { id: 1, tag: 'boundary', inputs: { gross_salary: 0.0, regime_code: 0 }, c_out: '0.000000', py_out: '0.0', repaired: false },
      { id: 2, tag: 'boundary', inputs: { gross_salary: 99999.99, regime_code: 1 }, c_out: '0.000000', py_out: '0.0', repaired: false },
      { id: 3, tag: 'boundary', inputs: { gross_salary: 100000.0, regime_code: 1 }, c_out: '2500.000000', py_out: '2500.0', repaired: false },
      { id: 4, tag: 'repaired', inputs: { gross_salary: 100005.0, regime_code: 1 }, c_out: '2501.000000', py_out: '2501.0', repaired: true },
      { id: 5, tag: 'boundary', inputs: { gross_salary: 500000.01, regime_code: 2 }, c_out: '44625.000000', py_out: '44625.0', repaired: false },
    ]
  }
  if (moduleData.module === 'ledger_modulo.c') {
    return [
      { id: 1, tag: 'repaired', inputs: { delta_amount: -7, num_buckets: 3 }, c_out: '-70', py_out: '-70', repaired: true },
      { id: 2, tag: 'repaired', inputs: { delta_amount: -10, num_buckets: 3 }, c_out: '-101', py_out: '-101', repaired: true },
      { id: 3, tag: 'boundary', inputs: { delta_amount: 0, num_buckets: 0 }, c_out: '0', py_out: '0', repaired: false },
      { id: 4, tag: 'boundary', inputs: { delta_amount: 7, num_buckets: 3 }, c_out: '63', py_out: '63', repaired: false },
    ]
  }
  return []
}

function computeMochiState({ loading, customLoading, moduleData, activeFn, proofResult, customResult }) {
  if (proofResult && !proofResult.valid) {
    return {
      state: 'MISMATCH',
      caption: proofResult.tamperedAttempt
        ? '1-byte tamper detected! Pinned Ed25519 key rejected the altered manifest.'
        : proofResult.reason,
    }
  }
  if (customResult && customResult.status === 'SANDBOX_ERROR') {
    return {
      state: 'MISMATCH',
      caption: `Sandbox error: ${customResult.error || 'Could not compile C binary.'}`,
    }
  }
  if (customResult && !customResult.matched) {
    return {
      state: 'MISMATCH',
      caption: `Custom input divergence caught: C=${customResult.c_output} vs Python=${customResult.python_output}.`,
    }
  }
  if (loading) {
    return { state: 'TESTING', caption: 'Running AST gate, differential oracle, and gcov analysis...' }
  }
  if (customLoading) {
    return { state: 'TESTING', caption: 'Executing your custom input side-by-side in C & Python 3...' }
  }
  if (!moduleData) return { state: 'IDLE', caption: null }
  if (moduleData.status === 'MANUAL_STUB_REQUIRED' || activeFn?.status === 'Manual Stub Required') {
    return { state: 'MANUAL_STUB', caption: null }
  }
  if (moduleData.status === 'NEEDS_REVIEW' || activeFn?.status === 'Needs Review') {
    return {
      state: 'MISMATCH',
      caption: 'Bounded 3-retry loop exhausted. Diagnostic Escalation Packet emitted for human review.',
    }
  }
  if (moduleData.status === 'VERIFIED_AFTER_REPAIR') {
    return {
      state: 'VERIFIED',
      caption: `Catch & repair complete! ${moduleData.pass_count}/${moduleData.total_tests} parity confirmed after ${moduleData.repair_attempts} repair.`,
    }
  }
  if (moduleData.status === 'VERIFIED') {
    return {
      state: 'VERIFIED',
      caption: `Pass@1 clean parity: ${moduleData.pass_count}/${moduleData.total_tests} verified & sealed.`,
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
  const [selectedSample, setSelectedSample] = useState(initialSample || SAMPLE_NAMES[0])
  const [uploadedSamples, setUploadedSamples] = useState({})
  const [useFixture, setUseFixture] = useState(true)
  const [studioMode, setStudioMode] = useState('simple') // 'simple' | 'pro'
  const [moduleData, setModuleData] = useState(null)
  const [activeFnIdx, setActiveFnIdx] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [animatedCount, setAnimatedCount] = useState(0)
  const [testFilter, setTestFilter] = useState('all')

  const [customInputs, setCustomInputs] = useState({})
  const [customResult, setCustomResult] = useState(null)
  const [customError, setCustomError] = useState('')
  const [customLoading, setCustomLoading] = useState(false)

  const [proofResult, setProofResult] = useState(null)
  const [proofLoading, setProofLoading] = useState(false)

  const [repoData, setRepoData] = useState(null)
  const [repoLoading, setRepoLoading] = useState(false)
  const [githubUrl, setGithubUrl] = useState('')
  const [batchProgress, setBatchProgress] = useState(null)
  const [showDevDrawer, setShowDevDrawer] = useState(false)
  const [showBaselineDrawer, setShowBaselineDrawer] = useState(false)
  const [showPricingModal, setShowPricingModal] = useState(false)

  const [reviewStates, setReviewStates] = useState({})
  const [editingPython, setEditingPython] = useState(false)
  const [editedPyDraft, setEditedPyDraft] = useState('')
  const [reviewMessage, setReviewMessage] = useState('')

  const [demoStepIdx, setDemoStepIdx] = useState(-1)
  const [demoAutoPlay, setDemoAutoPlay] = useState(false)
  const [pipelineLog, setPipelineLog] = useState([])

  const cEditorRef = useRef(null)
  const cMonacoRef = useRef(null)
  const decorationsRef = useRef([])
  const fileInputRef = useRef(null)
  const zipInputRef = useRef(null)

  const loadSample = async (name, cCode = null, fixtureMode = useFixture) => {
    setLoading(true)
    setError('')
    setCustomResult(null)
    setCustomError('')
    setProofResult(null)
    setEditingPython(false)
    setEditedPyDraft('')
    setReviewMessage('')
    try {
      const data = await analyzeModule({ moduleName: name, cCode, useFixture: fixtureMode })
      setModuleData(data)
      onModuleChange?.(data)
      setActiveFnIdx(0)
      const now = new Date().toLocaleTimeString([], { hour12: false })
      const entries = [
        { time: now, stage: 'AST GATE', detail: `Parsed ${data.functions?.length || 0} function(s) from ${data.module}`, tone: 'blueprint' },
      ]
      if (data.scrubbed_secrets?.length > 0) {
        entries.push({
          time: now,
          stage: 'SCRUBBER',
          detail: `Redacted ${data.scrubbed_secrets.map((s) => `${s.identifier} → ${s.placeholder}`).join(', ')} (original C kept local)`,
          tone: 'amber',
        })
      } else {
        entries.push({ time: now, stage: 'SCRUBBER', detail: 'No hardcoded secret patterns detected.', tone: 'neutral' })
      }
      if (data.status === 'MANUAL_STUB_REQUIRED') {
        const calls = (data.functions?.[0]?.side_effects || []).map((s) => s.call).join(', ')
        entries.push({
          time: now,
          stage: 'QUARANTINE',
          detail: `Stopped before Gemini — unsafe calls detected: ${calls || 'external I/O'}`,
          tone: 'plum',
        })
      } else {
        entries.push({
          time: now,
          stage: 'ORACLE',
          detail: `Compiled C vs Python: ${data.pass_count}/${data.total_tests} passed (${data.gcov_pct}% gcov, ${data.repair_attempts} repair)`,
          tone: data.pass_count === data.total_tests ? 'emerald' : 'signal',
        })
        if (data.manifest?.signature?.signature_b64) {
          entries.push({
            time: now,
            stage: 'ED25519',
            detail: `Manifest signed with pinned key (${data.manifest.signature.trusted_key_id})`,
            tone: 'emerald',
          })
        }
      }
      setPipelineLog(entries)
      const firstFn = data.functions?.[0]
      const params = getDefaultParams(data, firstFn)
      const defaults = {}
      params.forEach((p) => {
        if (p.name === 'gross_salary') defaults[p.name] = 100005.0
        else if (p.name === 'regime_code') defaults[p.name] = 1
        else if (p.name === 'delta_amount') defaults[p.name] = -7
        else if (p.name === 'num_buckets') defaults[p.name] = 3
        else defaults[p.name] = 0
      })
      setCustomInputs(defaults)
    } catch (err) {
      setError(err.message || 'Failed to analyze module')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const customCode = uploadedSamples[selectedSample] || null
    loadSample(selectedSample, customCode, customCode ? false : useFixture)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedSample])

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

  const activeFn = moduleData?.functions?.[activeFnIdx] || null

  useEffect(() => {
    const target = moduleData?.pass_count ?? 0
    const counter = { value: 0 }
    anime({
      targets: counter,
      value: target,
      round: 1,
      duration: 600,
      easing: 'easeOutExpo',
      update: () => setAnimatedCount(counter.value),
    })
  }, [moduleData])

  const highlightCLines = (cLines) => {
    if (!cEditorRef.current || !cMonacoRef.current || !cLines) return
    const [start, end] = cLines
    decorationsRef.current = cEditorRef.current.deltaDecorations(decorationsRef.current, [
      {
        range: new cMonacoRef.current.Range(start, 1, end, 1),
        options: { isWholeLine: true, className: 'monaco-line-highlight-amber' },
      },
    ])
    cEditorRef.current.revealLineInCenter(start)
  }

  const handlePythonCursorClick = (pyLine) => {
    const map = moduleData?.line_map || activeFn?.line_map || []
    const match = map.find((m) => pyLine >= m.py_lines[0] && pyLine <= m.py_lines[1])
    if (match) highlightCLines(match.c_lines)
  }

  const handleUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const text = await file.text()
    setUploadedSamples((prev) => ({ ...prev, [file.name]: text }))
    setSelectedSample(file.name)
    await loadSample(file.name, text, false)
    e.target.value = ''
  }

  const handleLoadRepo = async ({ mode = 'demo', url = '', zipFile = null }) => {
    setRepoLoading(true)
    setError('')
    try {
      const data = await ingestRepo({ mode, githubUrl: url, zipFile })
      setRepoData(data)
      setBatchProgress(null)
    } catch (err) {
      setError(err.message || 'Repo ingestion failed')
    } finally {
      setRepoLoading(false)
    }
  }

  const handleRunBatchOrder = async () => {
    if (!repoData?.call_graph?.nodes?.length) return
    const nodes = repoData.call_graph.nodes
    for (let i = 0; i < nodes.length; i += 1) {
      const node = nodes[i]
      setBatchProgress({ current: i + 1, total: nodes.length, active: node.function_name })
      setSelectedSample(node.module_name)
      const fileObj = repoData.files.find((f) => f.path === node.file)
      if (!node.gated) {
        await loadSample(node.module_name, fileObj?.c_code || null, useFixture)
      }
    }
    setBatchProgress({ current: nodes.length, total: nodes.length, active: 'Complete' })
  }

  const handleRunCustom = async () => {
    if (!moduleData || !activeFn) return
    setCustomLoading(true)
    setCustomError('')
    setCustomResult(null)
    try {
      const numericInputs = {}
      Object.entries(customInputs).forEach(([k, v]) => {
        numericInputs[k] = Number(v)
      })
      const res = await runCustomInput({
        moduleName: moduleData.module,
        functionName: activeFn.name,
        cCode: moduleData.original_c_code || moduleData.c_code,
        pythonCode: activeFn.python_code || moduleData.python_code,
        inputs: numericInputs,
      })
      setCustomResult(res)
    } catch (err) {
      setCustomError(err.message)
    } finally {
      setCustomLoading(false)
    }
  }

  const handleDownloadManifest = () => {
    if (!moduleData?.manifest) return
    const blob = new Blob([JSON.stringify(moduleData.manifest, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${moduleData.module}.manifest.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleExportDossier = () => {
    if (!moduleData) return
    const fnName = activeFn?.name || moduleData.module
    const key = `${moduleData.module}::${fnName}`
    const review = reviewStates[key] || activeFn?.review_state || 'pending_review'
    const md = [
      `# VeriModern Verification Dossier — ${moduleData.module}`,
      ``,
      `- **Function**: \`${fnName}\``,
      `- **Status**: \`${moduleData.status}\``,
      `- **Human Review Decision**: \`${review}\``,
      `- **Differential Parity**: ${moduleData.pass_count ?? 0}/${moduleData.total_tests ?? 0}`,
      `- **gcov Branch Coverage**: ${moduleData.gcov_pct ?? 0}%`,
      `- **Oracle Mutation Kill Rate**: 18/20 (90.0%) vs 0/20 Compile-Only`,
      `- **Secrets Scrubbed**: ${(moduleData.scrubbed_secrets || []).map((s) => `${s.identifier} -> ${s.placeholder}`).join(', ') || 'None'}`,
      `- **Ed25519 Signature**: ${moduleData.manifest?.signature?.signature_b64 ? 'Present (pinned key: ' + moduleData.manifest.signature.trusted_key_id + ')' : 'Not emitted'}`,
      ``,
      `> **Trust Framing**: Ed25519 signature proves integrity of this exact code, inputs, and test log since verification; correctness evidence comes from differential coverage, sanitizer checks, and mutation kill rate.`,
      ``,
      `## Original / Scrubbed C Source`,
      '```c',
      moduleData.c_code || '',
      '```',
      ``,
      `## Generated Python 3`,
      '```python',
      moduleData.python_code || '',
      '```',
    ].join('\n')

    const blob = new Blob([md], { type: 'text/markdown' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${moduleData.module}.dossier.md`
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleVerifyProof = async (tamper = false) => {
    if (!moduleData?.manifest) return
    setProofLoading(true)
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
    } finally {
      setProofLoading(false)
    }
  }

  const activeParams = getDefaultParams(moduleData, activeFn)
  const scrubbedCount = moduleData?.scrubbed_secrets?.length ?? 0
  const reviewKey = activeFn ? `${moduleData?.module}::${activeFn.name}` : ''
  const currentReviewState = reviewStates[reviewKey] || activeFn?.review_state || 'pending_review'
  const requiresHumanAttention =
    activeFn?.status === 'Manual Stub Required' ||
    activeFn?.status === 'Needs Review' ||
    Boolean(activeFn?.requires_human_review)

  const handleReviewDecision = async (decision) => {
    if (!moduleData || !activeFn) return
    setReviewMessage('')
    try {
      const res = await submitReviewDecision({
        module_name: moduleData.module,
        function_name: activeFn.name,
        decision,
        edited_python_code: decision === 'edited' ? editedPyDraft : null,
        c_code: moduleData.original_c_code || moduleData.c_code,
        rerun_verification: false,
      })
      setReviewStates((prev) => ({ ...prev, [reviewKey]: res.review_state }))
      if (decision === 'edited') {
        setEditingPython(false)
        setModuleData((prev) =>
          prev
            ? {
                ...prev,
                python_code: editedPyDraft,
                functions: prev.functions.map((f) =>
                  f.name === activeFn.name ? { ...f, python_code: editedPyDraft } : f
                ),
              }
            : prev
        )
      }
      setReviewMessage(`Saved review state: ${res.review_state.toUpperCase()}`)
    } catch (err) {
      setReviewMessage(`Error: ${err.message}`)
    }
  }

  const mochi = computeMochiState({
    loading,
    customLoading,
    moduleData,
    activeFn,
    proofResult,
    customResult,
  })

  const DEMO_FLOW_STEPS = [
    {
      title: '1. Secret Scrubber & AST Parse',
      duration: '0:00–0:25',
      say: 'payroll_tax.c loaded — DUMMY_API_KEY was scrubbed locally to __REDACTED_SECRET_1__ before Gemini ever saw it.',
      run: () => setSelectedSample('payroll_tax.c'),
    },
    {
      title: '2. Live Differential Match (100005.0)',
      duration: '0:25–0:55',
      say: 'Running gross_salary=100005, regime_code=1 live through real compiled gcc vs repaired Python (2501 == 2501).',
      run: () => handleRunCustom(),
    },
    {
      title: '3. Verify Ed25519 Integrity Proof',
      duration: '0:55–1:20',
      say: 'Manifest verified against pinned keys/ed25519_pub.pem — exact code, inputs, and test log intact.',
      run: () => handleVerifyProof(false),
    },
    {
      title: '4. Live 1-Byte Tamper Test',
      duration: '1:20–1:45',
      say: 'Altering gcov coverage by 0.1 immediately triggers TAMPER DETECTED from Ed25519 verification.',
      run: () => handleVerifyProof(true),
    },
    {
      title: '5. Negative Modulo Fix (ledger_modulo.c)',
      duration: '1:45–2:10',
      say: '(-7, 3) catches Python // and % drift (-98 vs C -70) and repairs to truncating division + math.fmod.',
      run: () => setSelectedSample('ledger_modulo.c'),
    },
    {
      title: '6. I/O Security Gate (legacy_io_audit.c)',
      duration: '2:10–2:35',
      say: 'fopen/fclose/socket quarantined upfront as MANUAL STUB REQUIRED — zero LLM calls, 0/0 tests.',
      run: () => setSelectedSample('legacy_io_audit.c'),
    },
    {
      title: '7. Measured Benchmarks (18/20 & 16/16)',
      duration: '2:35–3:00',
      say: 'Real gcc runs: 18/20 (90.0%) mutation kill rate vs 0/20 compile-only, and 10/16 → 16/16 corpus pass rate.',
      run: () => setShowBaselineDrawer(true),
    },
  ]

  const runDemoStep = (nextIdx) => {
    if (nextIdx < 0) {
      setDemoStepIdx(-1)
      setDemoAutoPlay(false)
      return
    }
    if (nextIdx >= DEMO_FLOW_STEPS.length) {
      setDemoAutoPlay(false)
      return
    }
    setDemoStepIdx(nextIdx)
    DEMO_FLOW_STEPS[nextIdx].run()
  }

  useEffect(() => {
    if (!demoAutoPlay || demoStepIdx < 0) return undefined
    const timer = setTimeout(() => {
      if (demoStepIdx + 1 < DEMO_FLOW_STEPS.length) {
        runDemoStep(demoStepIdx + 1)
      } else {
        setDemoAutoPlay(false)
      }
    }, 6500)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demoAutoPlay, demoStepIdx])

  return (
    <div className="min-h-screen flex flex-col bg-[#F3EFE6] text-[#1C1917]">
      {/* Analog Lab Header */}
      <header className="h-14 px-4 md:px-5 border-b-[1.5px] border-[#1C1917] bg-[#FAF8F3] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <button
            onClick={onBackToLanding}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#EAE4D7] border-[1.5px] border-[#1C1917] text-xs font-bold text-[#1C1917] hover:bg-[#1C1917] hover:text-[#FAF8F3] whitespace-nowrap transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Overview</span>
          </button>
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded bg-[#1C1917] flex items-center justify-center">
              <ShieldCheck className="w-4 h-4 text-[#10B981]" />
            </div>
            <span className="font-extrabold tracking-tight text-sm text-[#1C1917]">VeriModern</span>
            <span className="hidden md:inline text-[11px] font-mono text-[#57534E]">
              Analog Lab Studio
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs">
          {/* Simple vs Pro Mode Toggle */}
          <div className="inline-flex p-0.5 rounded-lg bg-[#EAE4D7] border-[1.5px] border-[#1C1917] shadow-tactile-sm">
            <button
              onClick={() => setStudioMode('simple')}
              className={`px-2.5 py-1 rounded text-[11px] font-bold whitespace-nowrap transition ${
                studioMode === 'simple'
                  ? 'bg-[#1D4ED8] text-white'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              Simple
            </button>
            <button
              onClick={() => setStudioMode('pro')}
              className={`px-2.5 py-1 rounded text-[11px] font-bold whitespace-nowrap transition ${
                studioMode === 'pro'
                  ? 'bg-[#1C1917] text-[#FAF8F3]'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              Pro
            </button>
          </div>
          {studioMode === 'pro' && (
            <>
              <button
                onClick={() => runDemoStep(0)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#D97706] hover:bg-[#B45309] border-[1.5px] border-[#1C1917] shadow-tactile-sm text-white font-bold whitespace-nowrap transition"
              >
                <Sparkles className="w-3.5 h-3.5" />
                3-Min Demo
              </button>
              <button
                onClick={() => setShowBaselineDrawer(true)}
                className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#FAF8F3] border-[1.5px] border-[#1C1917] shadow-tactile-sm text-[#1C1917] font-bold hover:bg-[#FEF3C7] whitespace-nowrap transition"
              >
                <BarChart3 className="w-3.5 h-3.5 text-[#D97706]" />
                Benchmarks
              </button>
              <button
                onClick={() => setShowDevDrawer(true)}
                className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#FAF8F3] border-[1.5px] border-[#1C1917] shadow-tactile-sm text-[#1C1917] font-bold hover:bg-[#DBEAFE] whitespace-nowrap transition"
              >
                <Terminal className="w-3.5 h-3.5 text-[#1D4ED8]" />
                CLI / CI
              </button>
              <button
                onClick={() => setShowPricingModal(true)}
                className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#FAF8F3] border-[1.5px] border-[#1C1917] shadow-tactile-sm text-[#1C1917] font-bold hover:bg-[#D1FAE5] whitespace-nowrap transition"
              >
                <CreditCard className="w-3.5 h-3.5 text-[#059669]" />
                Plans
              </button>
            </>
          )}
          <label className="flex items-center gap-1.5 cursor-pointer text-[#57534E] font-semibold whitespace-nowrap ml-1">
            <input
              type="checkbox"
              checked={useFixture}
              onChange={(e) => {
                setUseFixture(e.target.checked)
                loadSample(selectedSample, null, e.target.checked)
              }}
              className="accent-[#1D4ED8]"
            />
            Replay
          </label>
          <span
            className={`stamp px-2 py-0.5 rounded text-[10px] font-bold whitespace-nowrap ${
              isLiveBackendConfigured() && !useFixture
                ? 'bg-[#D1FAE5] text-[#065F46] border-[#065F46]'
                : 'bg-[#FEF3C7] text-[#92400E] border-[#92400E]'
            }`}
          >
            {isLiveBackendConfigured() && !useFixture ? 'LIVE API' : 'DEMO REPLAY'}
          </span>
        </div>
      </header>

      {/* Main 3-Panel Analog Lab Workbench */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0">
        {/* Left Sidebar — Warm Sand */}
        <aside className="lg:col-span-2 border-r-[1.5px] border-[#1C1917] bg-[#EAE4D7] p-3.5 flex flex-col gap-4 overflow-y-auto">
          <div>
            <h2 className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#57534E] mb-2">
              Samples
            </h2>
            <div className="flex flex-col gap-1.5">
              {[...SAMPLE_NAMES, ...Object.keys(uploadedSamples)].map((name) => {
                const isUploaded = Boolean(uploadedSamples[name])
                return (
                  <button
                    key={name}
                    onClick={() => setSelectedSample(name)}
                    className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left text-xs font-mono border-[1.5px] border-[#1C1917] transition ${
                      selectedSample === name
                        ? 'bg-[#DBEAFE] text-[#1E40AF] font-bold shadow-tactile-sm'
                        : 'bg-[#FAF8F3] text-[#1C1917] hover:bg-[#F3EFE6]'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <FileCode2 className="w-3.5 h-3.5 shrink-0 text-[#D97706]" />
                      <span className="truncate">{name}</span>
                    </span>
                    {isUploaded && (
                      <span className="stamp text-[8px] px-1 py-0.5 rounded bg-[#D1FAE5] text-[#065F46] border-[#065F46] shrink-0">
                        NEW
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
            <input ref={fileInputRef} type="file" accept=".c,.h" onChange={handleUpload} className="hidden" />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="mt-2.5 w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold border-[1.5px] border-dashed border-[#1C1917] bg-[#FAF8F3]/70 text-[#1C1917] hover:bg-[#FAF8F3] whitespace-nowrap transition"
            >
              <Upload className="w-3.5 h-3.5" />
              Upload .c
            </button>
          </div>

          {/* Redactions Summary (Pro Mode only) */}
          {studioMode === 'pro' && (
          <div className="px-3 py-2 rounded-lg bg-[#FAF8F3] border-[1.5px] border-[#1C1917] flex items-center justify-between text-[11px] font-mono">
            <span className="text-[#57534E] flex items-center gap-1.5 font-semibold">
              <Lock className="w-3.5 h-3.5 text-[#D97706]" />
              Redactions
            </span>
            <span
              className={`stamp px-1.5 py-0.5 rounded text-[10px] font-bold tabular-nums ${
                scrubbedCount > 0
                  ? 'bg-[#FEF3C7] text-[#92400E] border-[#92400E]'
                  : 'bg-[#EAE4D7] text-[#57534E] border-[#57534E]'
              }`}
            >
              {scrubbedCount}
            </span>
          </div>
          )}

          {/* Repo Sync (Pro Mode only) */}
          {studioMode === 'pro' && (
          <div className="p-2.5 rounded-xl bg-[#FAF8F3] border-[1.5px] border-[#1C1917] shadow-tactile-sm flex flex-col gap-1.5">
            <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#57534E] flex items-center gap-1.5">
              <FolderGit2 className="w-3.5 h-3.5 text-[#1D4ED8]" />
              Repo Sync
            </div>
            <button
              onClick={() => handleLoadRepo({ mode: 'demo' })}
              disabled={repoLoading}
              className="w-full px-2 py-1.5 rounded bg-[#DBEAFE] border-[1.5px] border-[#1E40AF] text-[#1E40AF] text-[10px] font-bold whitespace-nowrap"
            >
              {repoLoading ? 'Loading...' : 'Load Demo Repo'}
            </button>
            <input
              ref={zipInputRef}
              type="file"
              accept=".zip"
              onChange={(e) => {
                const zf = e.target.files?.[0]
                if (zf) handleLoadRepo({ mode: 'zip', zipFile: zf })
              }}
              className="hidden"
            />
            <button
              onClick={() => zipInputRef.current?.click()}
              className="w-full px-2 py-1 rounded bg-[#EAE4D7] border border-[#1C1917] text-[#1C1917] text-[10px] font-semibold"
            >
              Upload .zip Repo
            </button>
            <div className="flex gap-1">
              <input
                type="text"
                placeholder="GitHub URL"
                value={githubUrl}
                onChange={(e) => setGithubUrl(e.target.value)}
                className="flex-1 min-w-0 px-2 py-1 rounded bg-[#F3EFE6] border border-[#1C1917] text-[10px] font-mono text-[#1C1917]"
              />
              <button
                onClick={() => githubUrl && handleLoadRepo({ mode: 'github_url', url: githubUrl })}
                className="px-2 py-1 rounded bg-[#1C1917] text-[#FAF8F3] text-[10px] font-bold"
              >
                Sync
              </button>
            </div>
            {repoData && (
              <div className="pt-1.5 border-t border-[#1C1917]/20 flex flex-col gap-1">
                <div className="text-[10px] font-mono text-[#57534E] flex justify-between">
                  <span className="truncate">{repoData.repo_name}</span>
                  <span className="text-[#059669] font-bold">{repoData.summary.total_files}f</span>
                </div>
                <div className="flex items-center gap-1 text-[10px] font-mono text-[#57534E]">
                  <GitBranch className="w-3 h-3 text-[#D97706]" />
                  Order ({repoData.call_graph.execution_order.length})
                </div>
                {repoData.call_graph.nodes.map((node, i) => (
                  <button
                    key={node.id}
                    onClick={() => {
                      setSelectedSample(node.module_name)
                      const fileObj = repoData.files.find((f) => f.path === node.file)
                      loadSample(node.module_name, fileObj?.c_code || null, useFixture)
                    }}
                    className="text-left px-1.5 py-1 rounded bg-[#F3EFE6] border border-[#1C1917]/60 text-[10px] font-mono flex justify-between gap-1"
                  >
                    <span className="truncate">{i + 1}. {node.function_name}</span>
                    <span className={node.gated ? 'text-[#6D28D9] font-bold' : 'text-[#059669] font-bold'}>
                      {node.gated ? 'STUB' : 'RUN'}
                    </span>
                  </button>
                ))}
                <button
                  onClick={handleRunBatchOrder}
                  className="w-full py-1 rounded bg-[#D1FAE5] border border-[#065F46] text-[#065F46] text-[10px] font-bold"
                >
                  {batchProgress ? `${batchProgress.current}/${batchProgress.total} (${batchProgress.active})` : 'Run Batch'}
                </button>
              </div>
            )}
          </div>
          )}

          {/* Functions List (Pro Mode only) */}
          {studioMode === 'pro' && (
          <div className="flex-1">
            <h2 className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#57534E] mb-2">
              Functions
            </h2>
            <div className="flex flex-col gap-2">
              {(moduleData?.functions || []).map((fn, idx) => (
                <button
                  key={fn.name}
                  onClick={() => setActiveFnIdx(idx)}
                  className={`p-2.5 rounded-lg text-left border-[1.5px] border-[#1C1917] transition ${
                    idx === activeFnIdx ? 'bg-[#FAF8F3] shadow-tactile-sm' : 'bg-[#F3EFE6]/70'
                  }`}
                >
                  <div className="text-xs font-mono font-bold text-[#1C1917] truncate">{fn.name}</div>
                  <div className="mt-1.5 flex items-center justify-between gap-1">
                    <span
                      className={`stamp text-[9px] font-bold px-1.5 py-0.5 rounded whitespace-nowrap ${
                        STATUS_STAMP[fn.status] || 'bg-[#EAE4D7] text-[#1C1917] border-[#1C1917]'
                      }`}
                    >
                      {fn.status === 'Manual Stub Required' ? 'Manual Stub' : fn.status}
                    </span>
                    <span className="text-[10px] font-mono text-[#57534E] tabular-nums shrink-0">
                      L{fn.c_line_range?.[0]}–{fn.c_line_range?.[1]}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
          )}
        </aside>

        {/* Center Diff Workspace — Crisp Paper */}
        <main className="lg:col-span-7 flex flex-col min-h-0 overflow-y-auto p-3 gap-3">
          {/* Calm Step-by-Step Demo Strip (Simple Mode) */}
          {studioMode === 'simple' && (
            <div className="p-3 rounded-xl bg-[#FAF8F3] border-[1.5px] border-[#1C1917] shadow-tactile-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <span className="stamp text-[9px] font-bold px-2 py-0.5 rounded bg-[#DBEAFE] text-[#1E40AF] border-[#1E40AF] whitespace-nowrap">
                    STEP {Math.max(0, demoStepIdx) + 1} / {DEMO_FLOW_STEPS.length}
                  </span>
                  <span className="text-xs font-extrabold text-[#1C1917]">
                    {DEMO_FLOW_STEPS[Math.max(0, demoStepIdx)].title}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => runDemoStep(Math.max(0, Math.max(0, demoStepIdx) - 1))}
                    disabled={demoStepIdx <= 0}
                    className="inline-flex items-center gap-0.5 px-2 py-1 rounded bg-[#EAE4D7] border border-[#1C1917] text-[11px] font-bold disabled:opacity-40 whitespace-nowrap"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    Back
                  </button>
                  <button
                    onClick={() => runDemoStep(Math.min(DEMO_FLOW_STEPS.length - 1, Math.max(0, demoStepIdx) + 1))}
                    disabled={demoStepIdx >= DEMO_FLOW_STEPS.length - 1}
                    className="inline-flex items-center gap-0.5 px-2.5 py-1 rounded bg-[#1D4ED8] text-white border border-[#1C1917] text-[11px] font-bold disabled:opacity-40 whitespace-nowrap"
                  >
                    Next Step
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => {
                      if (demoStepIdx < 0) setDemoStepIdx(0)
                      setDemoAutoPlay((v) => !v)
                    }}
                    className={`px-2 py-1 rounded border border-[#1C1917] text-[10px] font-mono font-bold whitespace-nowrap ${
                      demoAutoPlay ? 'bg-[#FEE2E2] text-[#991B1B]' : 'bg-[#D1FAE5] text-[#065F46]'
                    }`}
                  >
                    {demoAutoPlay ? 'Pause' : 'Auto'}
                  </button>
                </div>
              </div>
              <p className="text-[11px] text-[#57534E] leading-snug">
                {DEMO_FLOW_STEPS[Math.max(0, demoStepIdx)].say}
              </p>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-lg bg-[#FEE2E2] border-[1.5px] border-[#991B1B] text-[#991B1B] text-xs font-semibold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              {error}
            </div>
          )}

          {scrubbedCount > 0 && (
            <div className="px-3.5 py-2 rounded-lg bg-[#FEF3C7] border-[1.5px] border-[#92400E] text-[#92400E] text-xs flex items-center gap-2 shadow-tactile-sm">
              <Lock className="w-4 h-4 shrink-0" />
              <div className="font-mono text-[11px] font-semibold">
                SECRET SCRUBBED LOCALLY:{' '}
                {moduleData.scrubbed_secrets.map((s) => `${s.identifier} → ${s.placeholder}`).join(' · ')}
              </div>
            </div>
          )}

          {loading ? (
            <div className="flex-1 min-h-[380px] flex items-center justify-center gap-2 text-[#57534E] text-sm font-mono bg-[#FAF8F3] rounded-xl border-[1.5px] border-[#1C1917]">
              <RefreshCw className="w-4 h-4 animate-spin text-[#1D4ED8]" />
              Verifying module against C oracle...
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 min-h-[390px]">
              <div className="flex flex-col border-[1.5px] border-[#1C1917] rounded-xl overflow-hidden bg-[#FAF8F3] shadow-tactile">
                <div className="px-3 py-2 text-[11px] font-mono font-bold text-[#92400E] border-b-[1.5px] border-[#1C1917] bg-[#FEF3C7] flex items-center justify-between">
                  <span>LEGACY C // SOURCE</span>
                  <span className="text-[#1C1917]">{moduleData?.module}</span>
                </div>
                <div className="flex-1 min-h-[350px]">
                  <Editor
                    height="100%"
                    language="c"
                    theme="vs"
                    value={moduleData?.c_code || ''}
                    onMount={(editor, monaco) => {
                      cEditorRef.current = editor
                      cMonacoRef.current = monaco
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

              <div className="flex flex-col border-[1.5px] border-[#1C1917] rounded-xl overflow-hidden bg-[#FAF8F3] shadow-tactile">
                <div className="px-3 py-2 text-[11px] font-mono font-bold text-[#1E40AF] border-b-[1.5px] border-[#1C1917] bg-[#DBEAFE] flex items-center justify-between">
                  <span>PYTHON 3 // GENERATED</span>
                  <span className="text-[#1E40AF]/80">click line → map C</span>
                </div>
                <div className="flex-1 min-h-[350px]">
                  <Editor
                    height="100%"
                    language="python"
                    theme="vs"
                    value={moduleData?.python_code || ''}
                    onMount={(editor) => {
                      editor.onMouseDown((e) => {
                        if (e.target?.position?.lineNumber) {
                          handlePythonCursorClick(e.target.position.lineNumber)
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
            </div>
          )}

          {/* 3-Column Comparison: What Normally Happens -> What We Prevented -> Our Correction */}
          {(() => {
            const prev = buildPreventionSummary(moduleData)
            if (!prev) return null
            return (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-[11px]">
                <div className="p-3 rounded-xl bg-[#FEE2E2] border-[1.5px] border-[#991B1B] shadow-tactile-sm flex flex-col gap-1.5">
                  <div className="stamp text-[9px] font-bold text-[#991B1B] border-[#991B1B] bg-[#FAF8F3] px-1.5 py-0.5 rounded self-start whitespace-nowrap">
                    1. NORMALLY HAPPENS
                  </div>
                  <p className="text-[#1C1917] leading-snug">{prev.normal}</p>
                  <code className="mt-auto font-mono text-[10px] bg-[#FAF8F3] border border-[#991B1B]/40 text-[#991B1B] px-2 py-1 rounded break-words">
                    - {prev.beforeCode}
                  </code>
                </div>

                <div className="p-3 rounded-xl bg-[#FEF3C7] border-[1.5px] border-[#92400E] shadow-tactile-sm flex flex-col gap-1.5">
                  <div className="stamp text-[9px] font-bold text-[#92400E] border-[#92400E] bg-[#FAF8F3] px-1.5 py-0.5 rounded self-start whitespace-nowrap">
                    2. WHAT WE PREVENTED
                  </div>
                  <p className="text-[#1C1917] leading-snug">{prev.prevented}</p>
                  <div className="mt-auto font-mono text-[10px] font-bold text-[#92400E]">
                    Caught BEFORE shipping to prod
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-[#D1FAE5] border-[1.5px] border-[#065F46] shadow-tactile-sm flex flex-col gap-1.5">
                  <div className="stamp text-[9px] font-bold text-[#065F46] border-[#065F46] bg-[#FAF8F3] px-1.5 py-0.5 rounded self-start whitespace-nowrap">
                    3. OUR CORRECTION
                  </div>
                  <p className="text-[#1C1917] leading-snug">{prev.correction}</p>
                  <code className="mt-auto font-mono text-[10px] bg-[#FAF8F3] border border-[#065F46]/40 text-[#065F46] px-2 py-1 rounded break-words">
                    + {prev.afterCode}
                  </code>
                </div>
              </div>
            )
          })()}

          {studioMode === 'pro' && moduleData?.counterexample && (
            <div className="p-3.5 rounded-xl bg-[#FAF8F3] border-[1.5px] border-[#1C1917] shadow-tactile-sm text-xs">
              <div className="font-bold text-[#92400E] mb-1 flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 text-[#D97706]" />
                Counterexample Caught & Bounded Auto-Repair
              </div>
              <div className="text-[#1C1917] mb-2">{moduleData.counterexample.diagnosis}</div>
              <div className="font-mono text-[11px] text-[#1C1917] bg-[#EAE4D7] px-2.5 py-1.5 rounded border border-[#1C1917] tabular-nums">
                inputs={JSON.stringify(moduleData.counterexample.inputs)} · C=
                <span className="font-bold text-[#92400E]">{moduleData.counterexample.c_output}</span> · Py(P1)=
                <span className="font-bold text-[#991B1B]">{moduleData.counterexample.python_output_before_repair}</span> → Py(Fixed)=
                <span className="font-bold text-[#065F46]">{moduleData.counterexample.python_output_after_repair}</span>
              </div>
            </div>
          )}

          {/* Live Pipeline Trace Log (Pro Mode only) */}
          {studioMode === 'pro' && pipelineLog.length > 0 && (
            <div className="p-3 rounded-xl bg-[#141413] border-[1.5px] border-[#1C1917] shadow-tactile-sm text-[11px] font-mono">
              <div className="flex items-center justify-between mb-1.5 text-[10px] text-[#A8A29E] uppercase tracking-widest">
                <span className="inline-flex items-center gap-1.5">
                  <Activity className="w-3 h-3 text-[#10B981]" />
                  Live Pipeline Trace (Under the Hood)
                </span>
                <span>{moduleData?.module}</span>
              </div>
              <div className="flex flex-col gap-1">
                {pipelineLog.map((entry, idx) => {
                  const colorMap = {
                    amber: 'text-[#F59E0B]',
                    emerald: 'text-[#10B981]',
                    plum: 'text-[#A78BFA]',
                    blueprint: 'text-[#60A5FA]',
                    signal: 'text-[#F87171]',
                    neutral: 'text-[#A8A29E]',
                  }
                  return (
                    <div key={idx} className="flex items-start gap-2 leading-snug">
                      <span className="text-[#78716C] shrink-0">[{entry.time}]</span>
                      <span className={`font-bold shrink-0 w-24 ${colorMap[entry.tone] || 'text-[#F4F4F5]'}`}>
                        {entry.stage}
                      </span>
                      <span className="text-[#F4F4F5]/90">{entry.detail}</span>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* Review Gate + Precise Trust Framing (Pro Mode only) */}
          {studioMode === 'pro' && activeFn && (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-xl bg-[#FAF8F3] border-[1.5px] border-[#1C1917] shadow-tactile-sm text-xs">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="font-extrabold text-[#1C1917]">Human Review Gate</span>
                  <span className="stamp text-[9px] font-bold px-2 py-0.5 rounded bg-[#DBEAFE] text-[#1E40AF] border-[#1E40AF] whitespace-nowrap">
                    {currentReviewState.replace('_', ' ')}
                  </span>
                </div>
                {requiresHumanAttention && currentReviewState === 'pending_review' && (
                  <div className="mb-2 text-[11px] font-medium text-[#92400E] bg-[#FEF3C7] border border-[#92400E] px-2 py-1 rounded">
                    Human review required before approving this function for export.
                  </div>
                )}
                {editingPython && (
                  <textarea
                    value={editedPyDraft}
                    onChange={(e) => setEditedPyDraft(e.target.value)}
                    rows={5}
                    className="w-full mb-2 p-2 rounded bg-white border-[1.5px] border-[#1C1917] font-mono text-[11px] text-[#1C1917]"
                  />
                )}
                <div className="flex flex-wrap gap-1.5">
                  <button
                    onClick={() => handleReviewDecision('accepted')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#D1FAE5] border-[1.5px] border-[#065F46] text-[#065F46] text-[11px] font-bold whitespace-nowrap"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Accept
                  </button>
                  {!editingPython ? (
                    <button
                      onClick={() => {
                        setEditedPyDraft(activeFn.python_code || moduleData?.python_code || '')
                        setEditingPython(true)
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#DBEAFE] border-[1.5px] border-[#1E40AF] text-[#1E40AF] text-[11px] font-bold whitespace-nowrap"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      Edit
                    </button>
                  ) : (
                    <button
                      onClick={() => handleReviewDecision('edited')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#1D4ED8] border-[1.5px] border-[#1C1917] text-white text-[11px] font-bold whitespace-nowrap"
                    >
                      Save Edit
                    </button>
                  )}
                  <button
                    onClick={() => handleReviewDecision('rejected')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FEE2E2] border-[1.5px] border-[#991B1B] text-[#991B1B] text-[11px] font-bold whitespace-nowrap"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    Reject
                  </button>
                </div>
                {reviewMessage && (
                  <div className="mt-1.5 text-[10px] font-mono text-[#57534E]">{reviewMessage}</div>
                )}
              </div>

              <div className="p-3.5 rounded-xl bg-[#FAF8F3] border-[1.5px] border-[#1C1917] shadow-tactile-sm text-[11px] text-[#57534E]">
                <div className="font-extrabold text-[#1C1917] mb-1 flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5 text-[#1D4ED8]" />
                  Trust & Proof Boundaries
                </div>
                <p className="leading-relaxed">
                  Ed25519 proves <strong className="text-[#1C1917]">integrity</strong> of this exact
                  code, inputs, and test log since verification; correctness evidence comes from
                  differential coverage, sanitizer checks, and our{' '}
                  <strong className="text-[#059669]">18/20 mutation kill rate</strong> — not universal
                  mathematical equivalence.
                </p>
              </div>
            </div>
          )}
        </main>

        {/* Right Inspector — Warm Sand */}
        <aside className="lg:col-span-3 border-l-[1.5px] border-[#1C1917] bg-[#EAE4D7] p-3.5 flex flex-col gap-3.5 overflow-y-auto">
          <MochiCompanion state={mochi.state} captionOverride={mochi.caption} compact />

          {/* Physical Parity & Coverage Gauge */}
          <div className="p-3.5 rounded-xl bg-[#FAF8F3] border-[1.5px] border-[#1C1917] shadow-tactile-sm tabular-nums">
            <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#57534E]">
              Live Oracle Console
            </div>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-3xl font-mono font-extrabold text-[#059669]">
                {animatedCount}/{moduleData?.total_tests ?? 0}
              </span>
              <span className="text-[11px] font-mono text-[#57534E]">
                {moduleData?.latency_ms ?? 0} ms
              </span>
            </div>
            <div className="mt-2.5">
              <div className="flex justify-between text-[10px] font-mono text-[#57534E] mb-1">
                <span>gcov branch cov</span>
                <span className="font-bold text-[#1C1917]">{moduleData?.gcov_pct ?? 0}%</span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-[#EAE4D7] border border-[#1C1917] overflow-hidden">
                <div
                  className="h-full bg-[#059669] transition-all duration-500"
                  style={{ width: `${Math.min(100, moduleData?.gcov_pct ?? 0)}%` }}
                />
              </div>
            </div>
          </div>

          {/* Judge Custom Input (full form in Pro; 1-click button in Simple) */}
          <div className="p-3.5 rounded-xl bg-[#FAF8F3] border-[1.5px] border-[#1C1917] shadow-tactile-sm">
            <h3 className="text-xs font-extrabold text-[#1C1917] mb-2">
              {studioMode === 'simple' ? 'Live Check' : 'Judge Custom Input'}
            </h3>
            {activeParams.length === 0 ? (
              <p className="text-[11px] text-[#57534E]">Quarantined (not runnable).</p>
            ) : (
              <div className="flex flex-col gap-2">
                {studioMode === 'pro' && activeParams.map((p) => (
                  <label key={p.name} className="text-[11px] font-mono text-[#57534E] flex flex-col gap-1">
                    <span>{p.name} ({p.c_type})</span>
                    <input
                      type="number"
                      step={p.c_type === 'double' || p.c_type === 'float' ? '0.01' : '1'}
                      value={customInputs[p.name] ?? ''}
                      onChange={(e) => setCustomInputs((prev) => ({ ...prev, [p.name]: e.target.value }))}
                      className="px-2.5 py-1.5 rounded-lg bg-white border-[1.5px] border-[#1C1917] text-xs font-mono text-[#1C1917]"
                    />
                  </label>
                ))}
                <button
                  onClick={handleRunCustom}
                  disabled={customLoading}
                  className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white border-[1.5px] border-[#1C1917] shadow-tactile-sm text-xs font-bold whitespace-nowrap"
                >
                  <Play className="w-3.5 h-3.5" />
                  {customLoading ? 'Running...' : 'Run C vs Python'}
                </button>
              </div>
            )}
            {customError && <p className="mt-2 text-[11px] text-[#991B1B] font-semibold">{customError}</p>}
            {customResult && (
              customResult.status === 'SANDBOX_ERROR' ? (
                <div className="mt-2 p-2.5 rounded-lg bg-[#FEE2E2] border-[1.5px] border-[#991B1B] text-[10px] font-mono text-[#991B1B]">
                  <div className="font-bold mb-1">SANDBOX ERROR · {customResult.latency_ms} ms</div>
                  <div className="break-words max-h-24 overflow-y-auto">{customResult.error}</div>
                </div>
              ) : (
                <div className="mt-2 p-2.5 rounded-lg bg-[#EAE4D7] border-[1.5px] border-[#1C1917] text-[11px] font-mono tabular-nums">
                  <div className="text-[#92400E] font-semibold">C : {customResult.c_output}</div>
                  <div className="text-[#1E40AF] font-semibold">Py: {customResult.python_output}</div>
                  <div className={`mt-1 font-extrabold ${customResult.matched ? 'text-[#065F46]' : 'text-[#991B1B]'}`}>
                    {customResult.matched ? 'MATCH' : 'MISMATCH'} · {customResult.latency_ms} ms
                  </div>
                </div>
              )
            )}
          </div>

          {/* Differential Test Case Inspector (Pro Mode only) */}
          {studioMode === 'pro' && (() => {
            const cases = buildSampleCases(moduleData)
            if (cases.length === 0) return null
            const filtered = cases.filter((c) => {
              if (testFilter === 'repaired') return c.repaired
              if (testFilter === 'boundary') return c.tag === 'boundary'
              return true
            })
            return (
              <div className="p-3.5 rounded-xl bg-[#FAF8F3] border-[1.5px] border-[#1C1917] shadow-tactile-sm">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <h3 className="text-xs font-extrabold text-[#1C1917] flex items-center gap-1 whitespace-nowrap">
                    <ListChecks className="w-3.5 h-3.5 text-[#1D4ED8]" />
                    Test Cases
                  </h3>
                  <div className="flex gap-1">
                    {[['all', 'All'], ['repaired', 'Fixed'], ['boundary', 'Edge']].map(([id, label]) => (
                      <button
                        key={id}
                        onClick={() => setTestFilter(id)}
                        className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold border whitespace-nowrap ${
                          testFilter === id
                            ? 'bg-[#DBEAFE] border-[#1E40AF] text-[#1E40AF]'
                            : 'bg-[#EAE4D7] border-[#1C1917]/40 text-[#57534E]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex flex-col gap-1.5 max-h-36 overflow-y-auto">
                  {filtered.map((c) => (
                    <div key={c.id} className="p-2 rounded bg-[#EAE4D7] border border-[#1C1917] text-[10px] font-mono flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-bold text-[#1C1917] truncate">
                          {Object.entries(c.inputs).map(([k, v]) => `${k}=${v}`).join(', ')}
                        </div>
                        <div className="text-[#57534E]">
                          C:{c.c_out} · Py:{c.py_out}{' '}
                          {c.repaired && <span className="text-[#92400E] font-bold">(FIXED)</span>}
                        </div>
                      </div>
                      <button
                        onClick={() => setCustomInputs({ ...c.inputs })}
                        className="px-2 py-1 rounded bg-[#FAF8F3] border border-[#1C1917] text-[#1D4ED8] font-bold whitespace-nowrap shrink-0"
                      >
                        Load
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )
          })()}

          {/* Ed25519 Verification Proof */}
          <div className="p-3.5 rounded-xl bg-[#FAF8F3] border-[1.5px] border-[#1C1917] shadow-tactile-sm">
            <h3 className="text-xs font-extrabold text-[#1C1917] mb-2 whitespace-nowrap">
              Ed25519 Verification Proof
            </h3>
            <div className="flex flex-col gap-2">
              {studioMode === 'pro' && (
              <button
                onClick={handleExportDossier}
                className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#EAE4D7] hover:bg-[#DBEAFE] text-xs font-bold text-[#1C1917] border-[1.5px] border-[#1C1917] whitespace-nowrap transition"
              >
                <FileDown className="w-3.5 h-3.5 text-[#1D4ED8]" />
                Export Dossier (.md)
              </button>
              )}
              {moduleData?.manifest ? (
                <>
                  {studioMode === 'pro' && (
                  <button
                    onClick={handleDownloadManifest}
                    className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#FAF8F3] hover:bg-[#EAE4D7] text-xs font-bold text-[#1C1917] border-[1.5px] border-[#1C1917] whitespace-nowrap transition"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download Manifest
                  </button>
                  )}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => handleVerifyProof(false)}
                      disabled={proofLoading}
                      className="px-2 py-1.5 rounded-lg bg-[#D1FAE5] border-[1.5px] border-[#065F46] text-[#065F46] text-[11px] font-bold whitespace-nowrap"
                    >
                      Verify Proof
                    </button>
                    <button
                      onClick={() => handleVerifyProof(true)}
                      disabled={proofLoading}
                      className="px-2 py-1.5 rounded-lg bg-[#FEE2E2] border-[1.5px] border-[#991B1B] text-[#991B1B] text-[11px] font-bold whitespace-nowrap"
                    >
                      1-Byte Tamper
                    </button>
                  </div>
                  {proofResult && (
                    <div
                      className={`p-2.5 rounded-lg border-[1.5px] text-[11px] font-mono font-bold ${
                        proofResult.valid
                          ? 'bg-[#D1FAE5] border-[#065F46] text-[#065F46]'
                          : 'bg-[#FEE2E2] border-[#991B1B] text-[#991B1B]'
                      }`}
                    >
                      {proofResult.reason}
                    </div>
                  )}
                </>
              ) : (
                <p className="text-[11px] text-[#57534E]">
                  No manifest emitted (module quarantined or awaiting verification).
                </p>
              )}
            </div>
          </div>
        </aside>
      </div>

      <DevWorkflowDrawer open={showDevDrawer} onClose={() => setShowDevDrawer(false)} />
      <BaselineMetricsDrawer open={showBaselineDrawer} onClose={() => setShowBaselineDrawer(false)} />
      <PricingModal open={showPricingModal} onClose={() => setShowPricingModal(false)} />

      {/* Floating 3-Min Guided Prototype Flow Bar (Pro Mode only — Simple Mode has inline bar) */}
      {studioMode === 'pro' && demoStepIdx >= 0 && (
        <div className="fixed bottom-4 left-4 z-50 w-[440px] max-w-[92vw] rounded-xl bg-[#FAF8F3] border-2 border-[#1C1917] shadow-tactile-lg overflow-hidden">
          <div className="px-3.5 py-2 bg-[#1C1917] text-[#FAF8F3] flex items-center justify-between text-[11px] font-mono">
            <span className="font-bold flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#F59E0B]" />
              3-MIN DEMO FLOW · {demoStepIdx + 1}/{DEMO_FLOW_STEPS.length}
            </span>
            <div className="flex items-center gap-2">
              <span className="text-[#A8A29E]">{DEMO_FLOW_STEPS[demoStepIdx].duration}</span>
              <button onClick={() => runDemoStep(-1)} className="hover:text-white">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
          <div className="p-3">
            <div className="text-xs font-extrabold text-[#1C1917]">
              {DEMO_FLOW_STEPS[demoStepIdx].title}
            </div>
            <p className="mt-1 text-[11px] text-[#57534E] leading-relaxed">
              {DEMO_FLOW_STEPS[demoStepIdx].say}
            </p>
            <div className="mt-2.5 flex items-center justify-between gap-2">
              <div className="flex gap-1.5">
                <button
                  onClick={() => runDemoStep(Math.max(0, demoStepIdx - 1))}
                  disabled={demoStepIdx === 0}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#EAE4D7] border border-[#1C1917] text-[11px] font-bold disabled:opacity-40"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  Back
                </button>
                <button
                  onClick={() => runDemoStep(demoStepIdx + 1)}
                  disabled={demoStepIdx === DEMO_FLOW_STEPS.length - 1}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#1D4ED8] text-white border border-[#1C1917] text-[11px] font-bold disabled:opacity-40"
                >
                  Next
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <button
                onClick={() => setDemoAutoPlay((v) => !v)}
                className={`px-2.5 py-1 rounded border border-[#1C1917] text-[10px] font-mono font-bold whitespace-nowrap ${
                  demoAutoPlay ? 'bg-[#FEE2E2] text-[#991B1B]' : 'bg-[#D1FAE5] text-[#065F46]'
                }`}
              >
                {demoAutoPlay ? 'PAUSE AUTO' : 'AUTO-PLAY'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

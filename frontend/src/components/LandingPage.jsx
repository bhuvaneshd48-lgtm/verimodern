import React, { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  ChevronDown,
  Lock,
  GitCompareArrows,
  ShieldAlert,
  ShieldCheck,
  FileCode2,
  Ban,
  CheckCircle2,
} from 'lucide-react'
import PricingSection from './PricingPlans.jsx'

const PIPELINE_STAGES = [
  {
    id: 'scrub',
    step: '01',
    title: 'Scrub & Parse',
    subtitle: 'AST Security Gate + Local Secret Redaction',
    description:
      'tree-sitter-c splits functions, quarantines unsafe network/OS/DB calls as MANUAL STUB REQUIRED, and redacts dummy credentials locally before Gemini sees a line of code.',
    color: '#D97706',
    stamp: 'bg-[#FEF3C7] text-[#92400E] border-[#92400E]',
    Icon: Lock,
    range: [0, 0.25],
  },
  {
    id: 'translate',
    step: '02',
    title: 'Line-Mapped Translation',
    subtitle: 'Structured AI Modernization with C↔Python Links',
    description:
      'Translates scrubbed C into clean Python 3 with an exact 1-based line_map so every translated statement clicks straight back to its original legacy C lines.',
    color: '#1D4ED8',
    stamp: 'bg-[#DBEAFE] text-[#1E40AF] border-[#1E40AF]',
    Icon: GitCompareArrows,
    range: [0.25, 0.5],
  },
  {
    id: 'oracle',
    step: '03',
    title: 'Differential Oracle + Bounded Repair',
    subtitle: '50+ Contract-Guided Inputs vs. Real gcc Binary',
    description:
      'Compiles the unmodified C source with gcc -O0 --coverage, catches subtle rounding, modulo, and int32 overflow bugs (18/20 mutation kill rate), and runs up to 3 targeted auto-repair retries.',
    color: '#DC2626',
    stamp: 'bg-[#FEE2E2] text-[#991B1B] border-[#991B1B]',
    Icon: ShieldAlert,
    range: [0.5, 0.75],
  },
  {
    id: 'proof',
    step: '04',
    title: 'Ed25519 Signed Proof',
    subtitle: 'Tamper-Evident Integrity Manifest',
    description:
      'Hashes exact code, inputs, and test log with SHA-256 and signs with Ed25519 against a pinned public key. Proves artifact integrity since verification — never hides uncertainty.',
    color: '#059669',
    stamp: 'bg-[#D1FAE5] text-[#065F46] border-[#065F46]',
    Icon: ShieldCheck,
    range: [0.75, 1.01],
  },
]

export default function LandingPage({ onLaunchStudio, onSelectSampleLaunch }) {
  const [proofMode, setProofMode] = useState('verimodern')
  const scrollSectionRef = useRef(null)
  const scrubVideoRef = useRef(null)
  const progressBarRef = useRef(null)
  const progressTextRef = useRef(null)
  const targetProgressRef = useRef(0)
  const currentProgressRef = useRef(0)
  const lastStageRef = useRef(0)
  const [activeStageIdx, setActiveStageIdx] = useState(0)
  const [reducedMotion, setReducedMotion] = useState(false)

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const apply = () => setReducedMotion(mq.matches)
    apply()
    mq.addEventListener?.('change', apply)
    return () => mq.removeEventListener?.('change', apply)
  }, [])

  useEffect(() => {
    if (reducedMotion) return undefined
    let rafId = null
    let lastPct = -1

    const updateTargetProgress = () => {
      const section = scrollSectionRef.current
      if (!section) return
      const rect = section.getBoundingClientRect()
      const scrollable = Math.max(1, section.offsetHeight - window.innerHeight)
      targetProgressRef.current = Math.max(0, Math.min(1, -rect.top / scrollable))
    }

    const tick = () => {
      const target = targetProgressRef.current
      const current = currentProgressRef.current
      const next = current + (target - current) * 0.14
      const clamped = Math.abs(target - next) < 0.0005 ? target : next
      currentProgressRef.current = clamped

      const video = scrubVideoRef.current
      if (video && video.duration && Number.isFinite(video.duration)) {
        const targetTime = clamped * video.duration
        if (!video.seeking && Math.abs(video.currentTime - targetTime) > 0.03) {
          video.currentTime = targetTime
        }
      }

      const pct = Math.round(clamped * 100)
      if (pct !== lastPct) {
        lastPct = pct
        const rawIdx = PIPELINE_STAGES.findIndex((s) => clamped >= s.range[0] && clamped < s.range[1])
        const stageIdxNow = rawIdx === -1 ? PIPELINE_STAGES.length - 1 : rawIdx
        const stageNow = PIPELINE_STAGES[stageIdxNow]
        if (progressBarRef.current) {
          progressBarRef.current.style.width = `${clamped * 100}%`
          progressBarRef.current.style.backgroundColor = stageNow.color
        }
        if (progressTextRef.current) {
          progressTextRef.current.textContent = `${pct}% · STAGE ${stageNow.step}/04`
          progressTextRef.current.style.color = stageNow.color
        }
        if (stageIdxNow !== lastStageRef.current) {
          lastStageRef.current = stageIdxNow
          setActiveStageIdx(stageIdxNow)
        }
      }

      rafId = requestAnimationFrame(tick)
    }

    updateTargetProgress()
    window.addEventListener('scroll', updateTargetProgress, { passive: true })
    window.addEventListener('resize', updateTargetProgress, { passive: true })
    rafId = requestAnimationFrame(tick)

    return () => {
      window.removeEventListener('scroll', updateTargetProgress)
      window.removeEventListener('resize', updateTargetProgress)
      if (rafId) cancelAnimationFrame(rafId)
    }
  }, [reducedMotion])

  const handleStageSelect = (idx) => {
    lastStageRef.current = idx
    setActiveStageIdx(idx)
    const stage = PIPELINE_STAGES[idx]
    const midpoint = Math.min(1, (stage.range[0] + Math.min(1, stage.range[1])) / 2)
    currentProgressRef.current = midpoint
    targetProgressRef.current = midpoint
    if (progressBarRef.current) {
      progressBarRef.current.style.width = `${midpoint * 100}%`
      progressBarRef.current.style.backgroundColor = stage.color
    }
    if (progressTextRef.current) {
      progressTextRef.current.textContent = `${Math.round(midpoint * 100)}% · STAGE ${stage.step}/04`
      progressTextRef.current.style.color = stage.color
    }
    const video = scrubVideoRef.current
    if (video && video.duration && Number.isFinite(video.duration) && !video.seeking) {
      video.currentTime = midpoint * video.duration
    }
  }

  const activeStage = PIPELINE_STAGES[activeStageIdx]

  return (
    <div className="min-h-screen text-[#1C1917]">
      {/* Warm Parchment Top Bar */}
      <nav className="fixed top-0 inset-x-0 z-40 h-16 px-6 md:px-10 flex items-center justify-between bg-[#F3EFE6]/95 backdrop-blur-sm border-b-[1.5px] border-[#1C1917]">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#1C1917] flex items-center justify-center shadow-tactile-sm">
            <ShieldCheck className="w-5 h-5 text-[#10B981]" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-extrabold tracking-tight text-base text-[#1C1917]">VeriModern</span>
            <span className="hidden sm:inline stamp text-[9px] px-1.5 py-0.5 rounded bg-[#EAE4D7] text-[#57534E] border-[#1C1917]">
              ANALOG LAB
            </span>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <a href="#pipeline" className="hidden sm:inline text-xs font-semibold text-[#57534E] hover:text-[#1C1917]">
            Pipeline
          </a>
          <a href="#governance" className="hidden sm:inline text-xs font-semibold text-[#57534E] hover:text-[#1C1917]">
            Governance
          </a>
          <a href="#pricing" className="hidden sm:inline text-xs font-semibold text-[#57534E] hover:text-[#1C1917]">
            Pricing
          </a>
          <button
            onClick={onLaunchStudio}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-bold border-[1.5px] border-[#1C1917] shadow-tactile-sm whitespace-nowrap transition"
          >
            Launch Verification Studio
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </nav>

      {/* Hero Section on Warm Drafting Parchment */}
      <section className="pt-28 pb-16 px-6 md:px-10">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7">
            <span className="stamp inline-flex items-center gap-1.5 px-3 py-1 rounded bg-[#FEF3C7] text-[#92400E] border-[#92400E] text-[10px] font-bold mb-5">
              CODE RED &apos;26 · NIVEUS PS 01 · VERIFIED C → PYTHON 3
            </span>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.06] text-[#1C1917]">
              AI modernizes{' '}
              <span className="text-[#D97706] underline decoration-[#D97706]/40 decoration-4 underline-offset-4">
                legacy C
              </span>
              .<br />
              The{' '}
              <span className="text-[#1D4ED8]">oracle</span> proves it.
            </h1>

            <p className="mt-5 text-base text-[#57534E] max-w-2xl leading-relaxed">
              VeriModern never lets AI grade its own homework. We scrub secrets locally, compile
              unmodified C with <code className="font-mono text-sm px-1 py-0.5 rounded bg-[#EAE4D7] border border-[#1C1917]/30 text-[#1C1917]">gcc --coverage</code>,
              run 50+ deterministic differential tests, catch{' '}
              <strong className="text-[#1C1917]">18/20 injected mutants</strong>, and seal an{' '}
              <strong className="text-[#059669]">Ed25519 integrity manifest</strong>.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                onClick={onLaunchStudio}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-bold border-[1.5px] border-[#1C1917] shadow-tactile whitespace-nowrap transition"
              >
                Launch Verification Studio
                <ArrowRight className="w-4 h-4" />
              </button>
              <a
                href="#pipeline"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#FAF8F3] hover:bg-[#EAE4D7] border-[1.5px] border-[#1C1917] shadow-tactile text-sm font-bold text-[#1C1917] whitespace-nowrap transition"
              >
                Explore Pipeline
                <ChevronDown className="w-4 h-4" />
              </a>
            </div>

            {/* Quick-Jump Sample Pills */}
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-mono text-[#57534E] uppercase tracking-wider">Jump:</span>
              {['payroll_tax.c', 'ledger_modulo.c', 'legacy_io_audit.c'].map((sample) => (
                <button
                  key={sample}
                  onClick={() => (onSelectSampleLaunch ? onSelectSampleLaunch(sample) : onLaunchStudio())}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#FAF8F3] hover:bg-[#DBEAFE] border-[1.5px] border-[#1C1917] text-[11px] font-mono font-semibold text-[#1C1917] shadow-tactile-sm whitespace-nowrap transition"
                >
                  <FileCode2 className="w-3 h-3 text-[#D97706]" />
                  {sample}
                </button>
              ))}
            </div>

            {/* Measured Numbers Bar */}
            <div className="mt-8 grid grid-cols-3 gap-3 max-w-xl tabular-nums">
              <div className="p-3.5 rounded-xl bg-[#FAF8F3] border-[1.5px] border-[#1C1917] shadow-tactile-sm">
                <div className="text-2xl font-mono font-extrabold text-[#059669]">18/20</div>
                <div className="text-[10px] font-mono text-[#57534E] mt-0.5">MUTATION KILL RATE</div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#FAF8F3] border-[1.5px] border-[#1C1917] shadow-tactile-sm">
                <div className="text-2xl font-mono font-extrabold text-[#1D4ED8]">16/16</div>
                <div className="text-[10px] font-mono text-[#57534E] mt-0.5">CORPUS POST-REPAIR</div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#FAF8F3] border-[1.5px] border-[#1C1917] shadow-tactile-sm">
                <div className="text-2xl font-mono font-extrabold text-[#D97706]">62.5%</div>
                <div className="text-[10px] font-mono text-[#57534E] mt-0.5">NAIVE PASS@1 (10/16)</div>
              </div>
            </div>
          </div>

          {/* Right: Recessed Dark Lab Monitor Frame */}
          <div className="lg:col-span-5 flex flex-col gap-4">
            <div className="rounded-2xl bg-[#FAF8F3] border-2 border-[#1C1917] shadow-tactile-lg overflow-hidden">
              <div className="bg-[#1C1917] p-2.5">
                <div className="flex items-center justify-between px-1 pb-2">
                  <span className="text-[9px] font-mono uppercase tracking-widest text-[#A8A29E]">
                    ORACLE-SCOPE // BALANCE MONITOR
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#10B981] animate-subtle-pulse" />
                    <span className="w-1.5 h-1.5 rounded-full bg-[#57534E]" />
                  </div>
                </div>
                <div className="rounded-lg overflow-hidden bg-[#141413] border border-[#292524] aspect-video">
                  <video
                    src="/assets/mochi_idle_warm_loop.mp4"
                    autoPlay
                    loop
                    muted
                    playsInline
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
              <div className="p-3.5 bg-[#FAF8F3] flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-lg overflow-hidden bg-[#141413] border-[1.5px] border-[#1C1917] shrink-0">
                    <img src="/assets/mochi_idle_warm.jpg" alt="Mochi" className="w-full h-full object-cover" />
                  </div>
                  <div>
                    <div className="text-xs font-extrabold text-[#1C1917]">Mochi Oracle Companion</div>
                    <div className="text-[11px] text-[#57534E]">
                      Live state reactions + voice command dock
                    </div>
                  </div>
                </div>
                <span className="stamp text-[9px] px-2 py-0.5 rounded bg-[#D1FAE5] text-[#065F46] border-[#065F46] whitespace-nowrap">
                  READY
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Naive AI vs. VeriModern Oracle Proof Strip */}
      <section className="py-12 px-6 md:px-10 bg-[#EAE4D7] border-y-[1.5px] border-[#1C1917]">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
            <div>
              <span className="stamp text-[10px] px-2 py-0.5 rounded bg-[#FAF8F3] text-[#1D4ED8] border-[#1D4ED8] font-bold">
                EVIDENCE LOG
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#1C1917] mt-2">
                Why single-pass AI fails legacy C semantics
              </h2>
            </div>
            <div className="inline-flex p-1 rounded-xl bg-[#FAF8F3] border-[1.5px] border-[#1C1917] shadow-tactile-sm self-start">
              <button
                onClick={() => setProofMode('naive')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition ${
                  proofMode === 'naive'
                    ? 'bg-[#FEE2E2] text-[#991B1B] border border-[#991B1B]'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                Naive Single-Pass AI
              </button>
              <button
                onClick={() => setProofMode('verimodern')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition ${
                  proofMode === 'verimodern'
                    ? 'bg-[#D1FAE5] text-[#065F46] border border-[#065F46]'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                VeriModern Oracle
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-[#FAF8F3] border-[1.5px] border-[#1C1917] shadow-tactile">
              <div className="font-mono text-xs font-bold text-[#D97706] mb-1">payroll_tax.c</div>
              <div className="text-sm font-bold text-[#1C1917] mb-1.5">
                {proofMode === 'naive' ? 'Silent Rounding Bug' : 'Caught & Auto-Repaired'}
              </div>
              <p className="text-xs text-[#57534E] leading-relaxed">
                {proofMode === 'naive'
                  ? "Python round(2500.5) uses banker's rounding (2500.0) instead of C floor(x + 0.5) (2501.0) on gross_salary=100005.0."
                  : 'Oracle flags 48/50 mismatch on 100005.0, triggers Try 1 repair to math.floor(x + 0.5), and confirms 50/50 parity.'}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#FAF8F3] border-[1.5px] border-[#1C1917] shadow-tactile">
              <div className="font-mono text-xs font-bold text-[#D97706] mb-1">ledger_modulo.c</div>
              <div className="text-sm font-bold text-[#1C1917] mb-1.5">
                {proofMode === 'naive' ? 'Negative Modulo Drift' : 'Truncating Division Fixed'}
              </div>
              <p className="text-xs text-[#57534E] leading-relaxed">
                {proofMode === 'naive'
                  ? 'Python // and % produce (-98) on (-7, 3) instead of C truncating / and signed remainder % (-70).'
                  : 'Counterexample (-7, 3) drives surgical patch to int(a / b) and math.fmod, hitting 50/50 parity.'}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#FAF8F3] border-[1.5px] border-[#1C1917] shadow-tactile">
              <div className="font-mono text-xs font-bold text-[#6D28D9] mb-1">legacy_io_audit.c</div>
              <div className="text-sm font-bold text-[#1C1917] mb-1.5">
                {proofMode === 'naive' ? 'Unsafe Hallucinated Stubs' : 'Quarantined Upfront'}
              </div>
              <p className="text-xs text-[#57534E] leading-relaxed">
                {proofMode === 'naive'
                  ? 'Invents unverified file/socket wrappers that silently corrupt logs or open network handles.'
                  : 'tree-sitter-c AST gate catches fopen/fclose/socket before any LLM call and marks MANUAL STUB REQUIRED.'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Scroll-Scrubbed 4-Stage Pipeline */}
      <section
        id="pipeline"
        ref={scrollSectionRef}
        className={`relative ${reducedMotion ? 'py-20' : 'h-[300vh]'}`}
      >
        <div
          className={
            reducedMotion
              ? 'px-6 md:px-10'
              : 'sticky top-0 h-screen flex flex-col justify-center px-6 md:px-10 pt-14 overflow-hidden'
          }
        >
          <div className="w-full max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Left: Recessed Lab Monitor for Mochi Tail Progress */}
            <div className="lg:col-span-6">
              <div className="rounded-2xl bg-[#FAF8F3] border-2 border-[#1C1917] shadow-tactile-lg overflow-hidden">
                <div className="bg-[#1C1917] p-2.5">
                  <div className="flex items-center justify-between px-1 pb-2 text-[10px] font-mono">
                    <span className="text-[#A8A29E]">MOCHI-SEQ // TAIL PROGRESS</span>
                    <span ref={progressTextRef} style={{ color: activeStage.color }} className="font-bold">
                      0% · STAGE 01/04
                    </span>
                  </div>
                  <div className="aspect-video rounded-lg overflow-hidden bg-[#141413] border border-[#292524]">
                    <video
                      ref={scrubVideoRef}
                      src="/assets/mochi_tail_progress.mp4"
                      muted
                      playsInline
                      preload="auto"
                      style={{ transform: 'translateZ(0)' }}
                      className="w-full h-full object-cover will-change-transform"
                    />
                  </div>
                </div>
                <div className="h-2.5 w-full bg-[#EAE4D7] border-t-[1.5px] border-[#1C1917]">
                  <div
                    ref={progressBarRef}
                    className="h-full will-change-[width]"
                    style={{ width: '0%', backgroundColor: activeStage.color }}
                  />
                </div>
              </div>
              <p className="mt-3 text-xs text-[#57534E] font-mono text-center">
                {reducedMotion
                  ? 'Reduced motion enabled — click any notebook tab to inspect stage'
                  : 'Scroll to scrub Mochi’s tail progress through stages 01 → 04'}
              </p>
            </div>

            {/* Right: Tactile Numbered Notebook Tabs */}
            <div className="lg:col-span-6 flex flex-col gap-3">
              <div className="mb-1">
                <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#1C1917]">
                  4-Stage Verification Pipeline
                </h2>
                <p className="text-sm text-[#57534E] mt-1">
                  Deterministic, auditable steps from legacy C source to signed proof manifest.
                </p>
              </div>

              {PIPELINE_STAGES.map((stage, idx) => {
                const isActive = idx === activeStageIdx
                const Icon = stage.Icon
                return (
                  <button
                    key={stage.id}
                    type="button"
                    onClick={() => handleStageSelect(idx)}
                    className={`w-full text-left p-4 rounded-xl border-[1.5px] border-[#1C1917] transition-all duration-200 ${
                      isActive
                        ? 'bg-[#FAF8F3] shadow-tactile'
                        : 'bg-[#EAE4D7]/80 opacity-75 hover:opacity-100'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`w-9 h-9 rounded-lg shrink-0 flex items-center justify-center border-[1.5px] ${stage.stamp}`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono font-extrabold" style={{ color: stage.color }}>
                            {stage.step}
                          </span>
                          <h3 className="text-sm font-bold text-[#1C1917]">{stage.title}</h3>
                        </div>
                        <div className="text-[11px] font-mono text-[#57534E] mt-0.5">{stage.subtitle}</div>
                        {isActive && (
                          <p className="mt-2 text-xs text-[#1C1917]/85 leading-relaxed">
                            {stage.description}
                          </p>
                        )}
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Governance & Security Band */}
      <section id="governance" className="py-16 px-6 md:px-10 bg-[#EAE4D7] border-t-[1.5px] border-[#1C1917]">
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-5 rounded-xl bg-[#FAF8F3] border-[1.5px] border-[#1C1917] shadow-tactile">
            <Lock className="w-5 h-5 text-[#D97706] mb-3" />
            <h3 className="text-sm font-bold text-[#1C1917]">Local Secret Redaction</h3>
            <p className="mt-1.5 text-xs text-[#57534E] leading-relaxed">
              Sensitive keys and tokens are scrubbed locally before any external model call while
              unmodified C stays on your machine for oracle compilation.
            </p>
          </div>
          <div className="p-5 rounded-xl bg-[#FAF8F3] border-[1.5px] border-[#1C1917] shadow-tactile">
            <Ban className="w-5 h-5 text-[#6D28D9] mb-3" />
            <h3 className="text-sm font-bold text-[#1C1917]">I/O & Side-Effect Gate</h3>
            <p className="mt-1.5 text-xs text-[#57534E] leading-relaxed">
              Network/OS/DB APIs are strictly quarantined as{' '}
              <code className="font-mono text-[#6D28D9] font-bold">MANUAL STUB REQUIRED</code>;
              deterministic local file I/O supports virtual record-and-replay simulation.
            </p>
          </div>
          <div className="p-5 rounded-xl bg-[#FAF8F3] border-[1.5px] border-[#1C1917] shadow-tactile">
            <CheckCircle2 className="w-5 h-5 text-[#059669] mb-3" />
            <h3 className="text-sm font-bold text-[#1C1917]">Honest Cryptographic Framing</h3>
            <p className="mt-1.5 text-xs text-[#57534E] leading-relaxed">
              Ed25519 proves integrity of this exact code, inputs, and test log since verification;
              correctness evidence comes from differential coverage and our 18/20 mutation kill rate.
            </p>
          </div>
        </div>
      </section>

      <PricingSection onLaunchStudio={onLaunchStudio} />
    </div>
  )
}

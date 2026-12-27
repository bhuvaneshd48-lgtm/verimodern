import React, { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  Lock,
  GitCompareArrows,
  ShieldAlert,
  ShieldCheck,
  FileCode2,
  Ban,
  CheckCircle2,
  Cog,
  Layers,
  CreditCard,
  Shield,
} from 'lucide-react'
import PricingSection from './PricingPlans.jsx'

const PIPELINE_STAGES = [
  {
    id: 'scrub',
    step: '01',
    title: 'AST Parse & Local Secret Redaction',
    subtitle: 'tree-sitter-c + Pre-AI Credential Scrubber',
    description:
      'Splits functions, quarantines unsafe I/O (fopen/socket/EXEC SQL) as MANUAL STUB REQUIRED, and scrubs keys like DUMMY_API_KEY locally before calling Gemini.',
    color: '#C97A2B',
    stamp: 'bg-[#FEF3C7] text-[#92400E] border-[#92400E]',
    Icon: Lock,
  },
  {
    id: 'translate',
    step: '02',
    title: 'Line-Mapped Translation',
    subtitle: 'Plain Structured JSON ({modern_code, line_map})',
    description:
      'Translates scrubbed C into Python 3 with exact 1-based line mappings so every C line clicks straight to its Python counterpart.',
    color: '#B08D57',
    stamp: 'bg-[#F5EFE4] text-[#1F2421] border-[#B08D57]',
    Icon: GitCompareArrows,
  },
  {
    id: 'oracle',
    step: '03',
    title: 'Differential Oracle + UBSan',
    subtitle: '50+ Contract-Guided & Boundary Inputs',
    description:
      'Compiles the unmodified C binary with gcc -O0 --coverage and catches silent traps (like adj = -7 negative division) plus signed overflow UB.',
    color: '#A63A32',
    stamp: 'bg-[#FEE2E2] text-[#A63A32] border-[#A63A32]',
    Icon: ShieldAlert,
  },
  {
    id: 'repair',
    step: '04',
    title: 'Bounded 3-Retry Repair & Review',
    subtitle: 'Auto-Verified or Human-Approved Delta',
    description:
      'Feeds shrunk counterexamples back into a max 3-retry repair loop and hands off every result to explicit Accept / Edit / Reject human review.',
    color: '#2E6F4E',
    stamp: 'bg-[#D1FAE5] text-[#2E6F4E] border-[#2E6F4E]',
    Icon: CheckCircle2,
  },
  {
    id: 'seal',
    step: '05',
    title: 'Ed25519 Signed Proof & Audit Bundle',
    subtitle: 'Tamper-Evident Manifest + .zip Export',
    description:
      'Seals SHA-256 artifact hashes with Ed25519 against pinned keys/ed25519_pub.pem and packages report, regression suite, and manifest into one .zip.',
    color: '#2E6F4E',
    stamp: 'bg-[#D1FAE5] text-[#065F46] border-[#065F46]',
    Icon: ShieldCheck,
  },
]

function BlendAsset({ src, fallbackSrc = null, alt, className = '' }) {
  const [currentSrc, setCurrentSrc] = useState(src)
  const [hidden, setHidden] = useState(false)
  if (hidden) return null
  return (
    <img
      src={currentSrc}
      alt={alt}
      onError={() => {
        if (fallbackSrc && currentSrc !== fallbackSrc) {
          setCurrentSrc(fallbackSrc)
        } else {
          setHidden(true)
        }
      }}
      className={className}
    />
  )
}

export default function LandingPage({ onLaunchStudio, onSelectSampleLaunch }) {
  const [proofMode, setProofMode] = useState('verimodern')
  const [activeStageIdx, setActiveStageIdx] = useState(0)
  const [reducedMotion, setReducedMotion] = useState(false)

  const heroBgRef = useRef(null)
  const gearLeftRef = useRef(null)
  const gearRightRef = useRef(null)
  const machineSectionRef = useRef(null)
  const machineImgRef = useRef(null)
  const stampSectionRef = useRef(null)
  const stampImgRef = useRef(null)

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

    const onScroll = () => {
      if (rafId) return
      rafId = requestAnimationFrame(() => {
        rafId = null
        const sy = Math.max(0, window.scrollY || 0)

        if (heroBgRef.current) {
          const fade = Math.max(0.35, 1 - sy / 650)
          heroBgRef.current.style.transform = `translate3d(0, ${sy * 0.25}px, 0)`
          heroBgRef.current.style.opacity = String(fade)
        }
        if (gearLeftRef.current) gearLeftRef.current.style.transform = `rotate(${sy * 0.08}deg)`
        if (gearRightRef.current) gearRightRef.current.style.transform = `rotate(${-sy * 0.08}deg)`

        if (machineSectionRef.current) {
          const rect = machineSectionRef.current.getBoundingClientRect()
          const total = Math.max(1, rect.height - window.innerHeight * 0.5)
          const p = Math.max(0, Math.min(1, (-rect.top + window.innerHeight * 0.25) / total))
          const stage = Math.min(PIPELINE_STAGES.length - 1, Math.floor(p * PIPELINE_STAGES.length))
          setActiveStageIdx((prev) => (prev === stage ? prev : stage))
          if (machineImgRef.current) {
            const zoom = 1 + p * 0.12
            const panY = (p - 0.5) * -28
            machineImgRef.current.style.transform = `translate3d(0, ${panY}px, 0) scale(${zoom})`
          }
        }

        if (stampSectionRef.current && stampImgRef.current) {
          const rect = stampSectionRef.current.getBoundingClientRect()
          const vh = window.innerHeight || 800
          const p = Math.max(0, Math.min(1, (vh - rect.top) / (vh * 0.75)))
          const ty = -40 * (1 - p)
          const sc = 1.08 - 0.08 * p
          stampImgRef.current.style.transform = `translate3d(0, ${ty}px, 0) scale(${sc})`
        }
      })
    }

    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      if (rafId) cancelAnimationFrame(rafId)
    }
  }, [reducedMotion])

  return (
    <div className="min-h-screen bg-[#F5EFE4] text-[#1F2421]">
      {/* Z-Pattern Top Bar: Brand Left -> Utility Nav with Leading Icons Right */}
      <nav className="fixed top-0 inset-x-0 z-40 h-16 px-6 md:px-10 flex items-center justify-between bg-[#F5EFE4]/95 backdrop-blur-sm border-b border-[#1F2421]/20">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#1F2421] flex items-center justify-center">
            <ShieldCheck className="w-5 h-5 text-[#2E6F4E]" />
          </div>
          <span className="font-extrabold tracking-tight text-base text-[#1F2421]">VeriModern</span>
          <span className="hidden sm:inline font-mono text-[10px] uppercase tracking-wider text-[#1F2421]/60 ml-1">
            Warm Analog Lab
          </span>
        </div>

        <div className="flex items-center gap-2 sm:gap-5">
          <a href="#pipeline" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1F2421]/75 hover:text-[#1F2421] px-2 py-1 rounded-md hover:bg-[#EAE4D7] transition">
            <Layers className="w-3.5 h-3.5 text-[#C97A2B]" />
            <span>Pipeline</span>
          </a>
          <a href="#governance" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1F2421]/75 hover:text-[#1F2421] px-2 py-1 rounded-md hover:bg-[#EAE4D7] transition">
            <Shield className="w-3.5 h-3.5 text-[#2E6F4E]" />
            <span>Security</span>
          </a>
          <a href="#pricing" className="hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold text-[#1F2421]/75 hover:text-[#1F2421] px-2 py-1 rounded-md hover:bg-[#EAE4D7] transition">
            <CreditCard className="w-3.5 h-3.5 text-[#B08D57]" />
            <span>Pricing</span>
          </a>
        </div>
      </nav>

      {/* 1. Hero Section: 1.25x Type Scale (40px -> 32px -> 16px), 62ch Measure, ONE Primary CTA */}
      <section className="relative overflow-hidden pt-28 pb-14 px-6 md:px-10">
        <div
          ref={heroBgRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center will-change-transform"
        >
          <BlendAsset
            src="/assets/hero-blueprint.png"
            fallbackSrc="/assets/hero_blueprint_plate.webp"
            alt="Hero Blueprint Background"
            className="w-full h-full object-cover mix-blend-multiply opacity-80"
          />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 text-left">
            <div className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-widest text-[#C97A2B] font-bold mb-4">
              <ShieldCheck className="w-3.5 h-3.5" />
              CODERED &apos;26 · NIVEUS PS 01 · C → PYTHON 3
            </div>

            <h1 className="text-[36px] sm:text-[40px] font-extrabold tracking-tight leading-[1.12] text-[#1F2421]">
              AI modernizes <span className="text-[#C97A2B]">legacy C</span>.
              <br />
              The <span className="text-[#2E6F4E]">oracle</span> proves it.
            </h1>

            <p className="mt-4 text-[16px] leading-[1.65] text-[#1F2421]/75 max-w-[60ch]">
              VeriModern never lets AI grade its own homework. We scrub secrets locally, compile
              unmodified C with <code className="font-mono text-sm px-1.5 py-0.5 rounded bg-[#EAE4D7] text-[#1F2421]">gcc --coverage</code>,
              catch silent rounding and negative-division drift, and seal every proof with <strong>Ed25519</strong>.
            </p>

            {/* Quick-Jump Starter Links (subtle text/link pills, not competing primary CTAs) */}
            <div className="mt-6 flex flex-wrap items-center gap-2">
              <span className="text-xs font-mono text-[#1F2421]/60 mr-1">Starter files:</span>
              {['tax_payroll.c', 'ledger_modulo.c', 'legacy_io_audit.c'].map((sample) => (
                <button
                  key={sample}
                  onClick={() => (onSelectSampleLaunch ? onSelectSampleLaunch(sample) : onLaunchStudio())}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FAF8F3] hover:bg-[#EAE4D7] border border-[#1F2421]/25 text-xs font-mono font-medium text-[#1F2421] whitespace-nowrap transition"
                >
                  <FileCode2 className="w-3.5 h-3.5 text-[#C97A2B]" />
                  {sample}
                </button>
              ))}
            </div>
          </div>

          {/* Right Column: Recessed Lab Monitor + ONE Primary CTA (Z-pattern bottom-right) */}
          <div className="lg:col-span-5 flex flex-col gap-4">
            <div className="rounded-2xl bg-[#FAF8F3] border-[1.5px] border-[#1F2421] shadow-tactile overflow-hidden p-2">
              <div className="bg-[#1F2421] rounded-lg p-2">
                <div className="flex items-center justify-between px-1 pb-1.5 text-[9px] font-mono text-[#B08D57]">
                  <span>ORACLE-SCOPE // BALANCE MONITOR</span>
                  <span className="w-2 h-2 rounded-full bg-[#2E6F4E]" />
                </div>
                <div className="rounded overflow-hidden bg-[#141413] aspect-video">
                  <video src="/assets/mochi_idle_warm_loop.mp4" autoPlay loop muted playsInline className="w-full h-full object-cover" />
                </div>
              </div>
              <div className="pt-3 pb-1 px-2 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <img
                    src="/assets/mochi_idle_warm.jpg"
                    alt="Mochi"
                    className="w-10 h-10 rounded-lg object-cover border border-[#1F2421]/30 bg-[#F5EFE4]"
                  />
                  <div className="text-left">
                    <div className="text-xs font-bold text-[#1F2421]">Mochi Oracle Companion</div>
                    <div className="text-[11px] text-[#1F2421]/65">Reacts to MATCH, MISMATCH &amp; seals</div>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold text-[#2E6F4E]">
                  <CheckCircle2 className="w-3.5 h-3.5" /> READY
                </span>
              </div>
            </div>

            {/* Single Primary Above-the-Fold CTA */}
            <button
              onClick={onLaunchStudio}
              className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#2E6F4E] hover:bg-[#24593E] text-[#FAF8F3] text-sm font-bold border-[1.5px] border-[#1F2421] shadow-tactile whitespace-nowrap transition"
            >
              <span>Launch Verification Studio</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* 2. Silent Drift Brass Gears + Categorical Bar Proof */}
      <section className="py-14 px-6 md:px-10 bg-[#EAE4D7]/80 border-y border-[#1F2421]/15">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-3 flex flex-col items-center justify-center gap-2">
            <div className="relative flex items-center justify-center h-32 w-full">
              <div ref={gearLeftRef} className="will-change-transform text-[#B08D57] -mr-4">
                <BlendAsset src="/assets/brass-gear.png" alt="Brass Gear" className="w-24 h-24 object-contain mix-blend-multiply" />
                <Cog className="w-20 h-20 hidden" />
              </div>
              <div ref={gearRightRef} className="will-change-transform text-[#C97A2B] mt-8">
                <Cog className="w-16 h-16" strokeWidth={1.6} />
              </div>
            </div>
            <span className="text-[10px] font-mono uppercase tracking-widest text-[#1F2421]/60">Silent Drift Detector</span>
          </div>

          <div className="lg:col-span-9 text-left">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <div>
                <h2 className="text-[28px] sm:text-[32px] font-extrabold tracking-tight text-[#1F2421]">
                  Why single-pass AI breaks legacy payroll
                </h2>
                <p className="text-sm text-[#1F2421]/70 max-w-[60ch] mt-1">
                  Categorical pass-rate comparison across our 16-function C corpus and 20-mutant gate.
                </p>
              </div>
              <div className="inline-flex p-1 rounded-xl bg-[#FAF8F3] border border-[#1F2421]/30">
                <button
                  onClick={() => setProofMode('naive')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition ${proofMode === 'naive' ? 'bg-[#FEE2E2] text-[#A63A32]' : 'text-[#1F2421]/65'}`}
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                  Naive AI
                </button>
                <button
                  onClick={() => setProofMode('verimodern')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition ${proofMode === 'verimodern' ? 'bg-[#D1FAE5] text-[#2E6F4E]' : 'text-[#1F2421]/65'}`}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  VeriModern Oracle
                </button>
              </div>
            </div>

            {/* Categorical Bar Chart */}
            <div className="mb-5 p-4 rounded-2xl bg-[#FAF8F3] border border-[#1F2421]/20 grid grid-cols-1 sm:grid-cols-2 gap-4 tabular-nums">
              <div>
                <div className="flex justify-between text-xs font-mono mb-1.5">
                  <span className="font-bold text-[#1F2421]">16-Function Corpus Parity</span>
                  <span className="font-bold text-[#2E6F4E]">{proofMode === 'naive' ? '10/16 (62.5%)' : '16/16 (100%)'}</span>
                </div>
                <div className="h-3 rounded-full bg-[#EAE4D7] overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${proofMode === 'naive' ? 'bg-[#A63A32]' : 'bg-[#2E6F4E]'}`}
                    style={{ width: proofMode === 'naive' ? '62.5%' : '100%' }}
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-xs font-mono mb-1.5">
                  <span className="font-bold text-[#1F2421]">20-Mutant Kill Rate</span>
                  <span className="font-bold text-[#2E6F4E]">{proofMode === 'naive' ? '0/20 (0.0%)' : '18/20 (90.0%)'}</span>
                </div>
                <div className="h-3 rounded-full bg-[#EAE4D7] overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${proofMode === 'naive' ? 'bg-[#A63A32]' : 'bg-[#2E6F4E]'}`}
                    style={{ width: proofMode === 'naive' ? '4%' : '90%' }}
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-5 rounded-2xl bg-[#FAF8F3] border border-[#1F2421]/20">
                <div className="font-mono text-xs font-bold text-[#C97A2B]">tax_payroll.c</div>
                <p className="mt-2 text-xs leading-relaxed text-[#1F2421]/75">
                  {proofMode === 'naive'
                    ? 'adj = -7 with Python // gives -3 (-300 bonus) vs C -2 (-200), silently losing ₹100 per affected employee.'
                    : 'Catches adj = -7 mismatch, repairs to int(adj / 3) * 100, and flags monthly = 200000000 as NO RELIABLE ANSWER.'}
                </p>
              </div>
              <div className="p-5 rounded-2xl bg-[#FAF8F3] border border-[#1F2421]/20">
                <div className="font-mono text-xs font-bold text-[#C97A2B]">ledger_modulo.c</div>
                <p className="mt-2 text-xs leading-relaxed text-[#1F2421]/75">
                  {proofMode === 'naive'
                    ? 'Python // and % produce -98 on (-7, 3) instead of C truncating / and signed % (-70).'
                    : 'Repairs to int(a / b) and math.fmod, hitting 50/50 parity and 100% gcov.'}
                </p>
              </div>
              <div className="p-5 rounded-2xl bg-[#FAF8F3] border border-[#1F2421]/20">
                <div className="font-mono text-xs font-bold text-[#6D28D9]">legacy_io_audit.c</div>
                <p className="mt-2 text-xs leading-relaxed text-[#1F2421]/75">
                  {proofMode === 'naive'
                    ? 'Invents unverified file/socket wrappers that silently corrupt logs or open network handles.'
                    : 'Quarantines fopen/fclose/socket upfront as MANUAL STUB REQUIRED with zero fake pass claims.'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. 5-Stage Exploded Verification Machine (Sticky Right Column) */}
      <section id="pipeline" ref={machineSectionRef} className="py-20 px-6 md:px-10">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-6 space-y-4 text-left">
            <h2 className="text-[32px] font-extrabold tracking-tight text-[#1F2421]">5-Stage Verification Machine</h2>
            <p className="text-sm leading-relaxed text-[#1F2421]/70 max-w-[58ch]">
              Every stage is grounded, auditable, and explicit about what finite testing cannot prove.
            </p>
            <div className="space-y-3 pt-2">
              {PIPELINE_STAGES.map((stage, idx) => {
                const Icon = stage.Icon
                const active = idx === activeStageIdx
                return (
                  <button
                    key={stage.id}
                    type="button"
                    onClick={() => setActiveStageIdx(idx)}
                    className={`w-full text-left p-4 rounded-2xl border transition ${
                      active ? 'bg-[#FAF8F3] border-[#1F2421] shadow-tactile-sm' : 'bg-[#EAE4D7]/60 border-[#1F2421]/20 opacity-80'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className={`w-9 h-9 rounded-lg shrink-0 flex items-center justify-center border ${stage.stamp}`}>
                        <Icon className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-sm font-bold text-[#1F2421]">
                          <span className="font-mono mr-2" style={{ color: stage.color }}>{stage.step}</span>
                          {stage.title}
                        </div>
                        <div className="text-[11px] font-mono text-[#1F2421]/60">{stage.subtitle}</div>
                        <p className="mt-1.5 text-xs text-[#1F2421]/80 leading-relaxed max-w-[55ch]">{stage.description}</p>
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>

          <div className="lg:col-span-6 lg:sticky lg:top-24">
            <div className="rounded-2xl bg-[#FAF8F3] border-[1.5px] border-[#1F2421] shadow-tactile overflow-hidden p-3">
              <div className="aspect-[4/3] rounded-lg overflow-hidden bg-[#141413] flex items-center justify-center">
                <div ref={machineImgRef} className="w-full h-full will-change-transform">
                  <BlendAsset
                    src="/assets/verification-machine.png"
                    fallbackSrc="/assets/mochi_idle_warm.jpg"
                    alt="5-Stage Verification Machine"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between text-xs font-mono">
                <span className="text-[#1F2421]/60">ACTIVE STAGE</span>
                <span className="inline-flex items-center gap-1.5 font-bold text-[#2E6F4E]">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {PIPELINE_STAGES[activeStageIdx].step} · {PIPELINE_STAGES[activeStageIdx].title}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Security & Redaction Stamp Callout */}
      <section id="governance" ref={stampSectionRef} className="py-16 px-6 md:px-10 bg-[#EAE4D7]/80 border-t border-[#1F2421]/15">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-4 flex justify-center">
            <div ref={stampImgRef} className="will-change-transform">
              <BlendAsset
                src="/assets/redaction-stamp.png"
                fallbackSrc="/assets/mochi_scrub.png"
                alt="Redaction Stamp"
                className="w-52 h-52 object-contain rounded-2xl border border-[#1F2421]/25 bg-[#F5EFE4] mix-blend-multiply"
              />
            </div>
          </div>
          <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-3 gap-4 text-left">
            <div className="p-5 rounded-2xl bg-[#FAF8F3] border border-[#1F2421]/20">
              <Lock className="w-5 h-5 text-[#C97A2B] mb-2" />
              <h3 className="text-sm font-bold text-[#1F2421]">Local Secret Scrubbing</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#1F2421]/75">Keys become <code>__REDACTED_SECRET_1__</code> before Gemini sees code; unmodified C stays local.</p>
            </div>
            <div className="p-5 rounded-2xl bg-[#FAF8F3] border border-[#1F2421]/20">
              <Ban className="w-5 h-5 text-[#A63A32] mb-2" />
              <h3 className="text-sm font-bold text-[#1F2421]">Safety Gate</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#1F2421]/75">Unsafe I/O is flagged <code>MANUAL STUB REQUIRED</code> upfront with zero fake verification.</p>
            </div>
            <div className="p-5 rounded-2xl bg-[#FAF8F3] border border-[#1F2421]/20">
              <ShieldCheck className="w-5 h-5 text-[#2E6F4E] mb-2" />
              <h3 className="text-sm font-bold text-[#1F2421]">Enterprise Roadmap</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#1F2421]/75">VPC, Vertex AI ZDR, Cloud KMS &amp; AES-256-GCM are planned roadmap controls — not live in this local demo.</p>
            </div>
          </div>
        </div>
      </section>

      <PricingSection onLaunchStudio={onLaunchStudio} />
    </div>
  )
}

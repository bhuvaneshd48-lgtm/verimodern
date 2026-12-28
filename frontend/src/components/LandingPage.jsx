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
    color: '#2563EB',
    stamp: 'bg-zinc-100 text-zinc-800 border-zinc-300',
    Icon: Lock,
  },
  {
    id: 'translate',
    step: '02',
    title: 'Line-Mapped Translation',
    subtitle: 'Plain Structured JSON ({modern_code, line_map})',
    description:
      'Translates scrubbed C into Python 3 with exact 1-based line mappings so every C line clicks straight to its Python counterpart.',
    color: '#2563EB',
    stamp: 'bg-zinc-100 text-zinc-800 border-zinc-300',
    Icon: GitCompareArrows,
  },
  {
    id: 'oracle',
    step: '03',
    title: 'Differential Oracle + UBSan',
    subtitle: '50+ Contract-Guided & Boundary Inputs',
    description:
      'Compiles the unmodified C binary with gcc -O0 --coverage and catches silent traps (like adj = -7 negative division) plus signed overflow UB.',
    color: '#2563EB',
    stamp: 'bg-zinc-100 text-zinc-800 border-zinc-300',
    Icon: ShieldAlert,
  },
  {
    id: 'repair',
    step: '04',
    title: 'Bounded 3-Retry Repair & Review',
    subtitle: 'Auto-Verified or Human-Approved Delta',
    description:
      'Feeds shrunk counterexamples back into a max 3-retry repair loop and hands off every result to explicit Accept / Edit / Reject human review.',
    color: '#2563EB',
    stamp: 'bg-zinc-100 text-zinc-800 border-zinc-300',
    Icon: CheckCircle2,
  },
  {
    id: 'seal',
    step: '05',
    title: 'Ed25519 Signed Proof & Audit Bundle',
    subtitle: 'Tamper-Evident Manifest + .zip Export',
    description:
      'Seals SHA-256 artifact hashes with Ed25519 against pinned keys/ed25519_pub.pem and packages report, regression suite, and manifest into one .zip.',
    color: '#2563EB',
    stamp: 'bg-zinc-100 text-zinc-800 border-zinc-300',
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
    <div className="min-h-screen bg-white text-zinc-900">
      {/* Z-Pattern Top Bar */}
      <nav className="fixed top-0 inset-x-0 z-40 h-16 px-6 md:px-10 flex items-center justify-between bg-white/95 backdrop-blur-sm border-b border-zinc-200">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5 text-white" />
          </div>
          <span className="font-extrabold tracking-tight text-base text-zinc-900">VeriModern</span>
          <span className="hidden sm:inline font-mono text-[10px] uppercase tracking-wider text-zinc-400 ml-1">
            Verification Workbench
          </span>
        </div>

        <div className="flex items-center gap-2 sm:gap-5">
          <a href="#pipeline" className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-600 hover:text-zinc-900 px-2.5 py-1.5 rounded-lg hover:bg-zinc-100 transition">
            <Layers className="w-3.5 h-3.5 text-blue-600" />
            <span>Pipeline</span>
          </a>
          <a href="#governance" className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-600 hover:text-zinc-900 px-2.5 py-1.5 rounded-lg hover:bg-zinc-100 transition">
            <Shield className="w-3.5 h-3.5 text-blue-600" />
            <span>Security</span>
          </a>
          <a href="#pricing" className="hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-600 hover:text-zinc-900 px-2.5 py-1.5 rounded-lg hover:bg-zinc-100 transition">
            <CreditCard className="w-3.5 h-3.5 text-blue-600" />
            <span>Pricing</span>
          </a>
        </div>
      </nav>

      {/* 1. Hero Section */}
      <section className="relative overflow-hidden pt-28 pb-16 px-6 md:px-10 bg-white">
        <div
          ref={heroBgRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center will-change-transform opacity-20"
        >
          <BlendAsset
            src="/assets/hero-blueprint.png"
            fallbackSrc="/assets/hero_blueprint_plate.webp"
            alt="Hero Blueprint Background"
            className="w-full h-full object-cover mix-blend-multiply opacity-60"
          />
        </div>

        <div className="relative z-10 max-w-4xl mx-auto text-center flex flex-col items-center">
          <div className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-widest text-blue-600 font-bold mb-4">
            <ShieldCheck className="w-3.5 h-3.5" />
            CODERED &apos;26 · NIVEUS PS 01 · C → PYTHON 3
          </div>

          <h1 className="text-[38px] sm:text-[48px] font-extrabold tracking-tight leading-[1.12] text-zinc-900">
            AI modernizes legacy C.
            <br />
            The <span className="text-blue-600">differential oracle</span> proves it.
          </h1>

          <p className="mt-5 text-[16px] leading-[1.65] text-zinc-600 max-w-[60ch]">
            VeriModern never lets AI grade its own homework. We scrub secrets locally, compile
            unmodified C with <code className="font-mono text-sm px-1.5 py-0.5 rounded bg-zinc-100 text-zinc-900 border border-zinc-200">gcc --coverage</code>,
            catch silent rounding and negative-division drift, and seal every proof with <strong>Ed25519</strong>.
          </p>

          <div className="mt-7 flex flex-col items-center">
            <button
              onClick={onLaunchStudio}
              className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold shadow-sm whitespace-nowrap transition"
            >
              <span>Launch Verification Studio</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* 2. Silent Drift Detector + Categorical Bar Proof */}
      <section className="py-16 px-6 md:px-10 bg-zinc-50 border-y border-zinc-200">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-3 flex flex-col items-center justify-center gap-2">
            <div className="relative flex items-center justify-center h-32 w-full">
              <div ref={gearLeftRef} className="will-change-transform text-zinc-400 -mr-4">
                <BlendAsset src="/assets/brass-gear.png" alt="Gear" className="w-24 h-24 object-contain mix-blend-multiply opacity-75" />
                <Cog className="w-20 h-20 hidden" />
              </div>
              <div ref={gearRightRef} className="will-change-transform text-blue-600 mt-8">
                <Cog className="w-16 h-16" strokeWidth={1.6} />
              </div>
            </div>
            <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">Silent Drift Detector</span>
          </div>

          <div className="lg:col-span-9 text-left">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <div>
                <h2 className="text-[28px] sm:text-[32px] font-extrabold tracking-tight text-zinc-900">
                  Why single-pass AI breaks legacy payroll
                </h2>
                <p className="text-sm text-zinc-600 max-w-[60ch] mt-1">
                  Categorical pass-rate comparison across our 16-function C corpus and 2,000-case differential oracle.
                </p>
              </div>
              <div className="inline-flex p-1 rounded-xl bg-white border border-zinc-200">
                <button
                  onClick={() => setProofMode('naive')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition ${proofMode === 'naive' ? 'bg-red-50 text-red-700' : 'text-zinc-500 hover:text-zinc-900'}`}
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                  Naive AI
                </button>
                <button
                  onClick={() => setProofMode('verimodern')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition ${proofMode === 'verimodern' ? 'bg-blue-50 text-blue-700' : 'text-zinc-500 hover:text-zinc-900'}`}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  VeriModern Oracle
                </button>
              </div>
            </div>

            {/* Categorical Bar Chart */}
            <div className="mb-5 p-4 rounded-2xl bg-white border border-zinc-200 tabular-nums">
              <div>
                <div className="flex justify-between text-xs font-mono mb-1.5">
                  <span className="font-bold text-zinc-900">16-Function Corpus Parity</span>
                  <span className={`font-bold ${proofMode === 'naive' ? 'text-red-600' : 'text-blue-600'}`}>
                    {proofMode === 'naive' ? '10/16 (62.5%)' : '16/16 (100%)'}
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-zinc-100 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${proofMode === 'naive' ? 'bg-red-500' : 'bg-blue-600'}`}
                    style={{ width: proofMode === 'naive' ? '62.5%' : '100%' }}
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-5 rounded-2xl bg-white border border-zinc-200">
                <div className="font-mono text-xs font-bold text-zinc-900">tax_payroll.c</div>
                <p className="mt-2 text-xs leading-relaxed text-zinc-600">
                  {proofMode === 'naive'
                    ? 'adj = -7 with Python // gives -3 (-300 bonus) vs C -2 (-200), silently losing ₹100 per affected employee.'
                    : 'Catches adj = -7 mismatch, repairs to int(adj / 3) * 100, and flags monthly = 200000000 as NO RELIABLE ANSWER.'}
                </p>
              </div>
              <div className="p-5 rounded-2xl bg-white border border-zinc-200">
                <div className="font-mono text-xs font-bold text-zinc-900">ledger_modulo.c</div>
                <p className="mt-2 text-xs leading-relaxed text-zinc-600">
                  {proofMode === 'naive'
                    ? 'Python // and % produce -98 on (-7, 3) instead of C truncating / and signed % (-70).'
                    : 'Repairs to int(a / b) and math.fmod, hitting 50/50 parity and 100% gcov.'}
                </p>
              </div>
              <div className="p-5 rounded-2xl bg-white border border-zinc-200">
                <div className="font-mono text-xs font-bold text-zinc-900">legacy_io_audit.c</div>
                <p className="mt-2 text-xs leading-relaxed text-zinc-600">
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
      <section id="pipeline" ref={machineSectionRef} className="py-20 px-6 md:px-10 bg-white">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-6 space-y-4 text-left">
            <h2 className="text-[32px] font-extrabold tracking-tight text-zinc-900">5-Stage Verification Machine</h2>
            <p className="text-sm leading-relaxed text-zinc-600 max-w-[58ch]">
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
                      active ? 'bg-white border-blue-600 ring-1 ring-blue-600/20 shadow-sm' : 'bg-zinc-50 border-zinc-200 opacity-80 hover:opacity-100'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className={`w-9 h-9 rounded-lg shrink-0 flex items-center justify-center border ${active ? 'bg-blue-50 text-blue-600 border-blue-200' : stage.stamp}`}>
                        <Icon className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-sm font-bold text-zinc-900">
                          <span className="font-mono mr-2 text-blue-600">{stage.step}</span>
                          {stage.title}
                        </div>
                        <div className="text-[11px] font-mono text-zinc-500">{stage.subtitle}</div>
                        <p className="mt-1.5 text-xs text-zinc-600 leading-relaxed max-w-[55ch]">{stage.description}</p>
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>

          <div className="lg:col-span-6 lg:sticky lg:top-24">
            <div className="rounded-2xl bg-white border border-zinc-200 shadow-sm overflow-hidden p-3">
              <div
                ref={machineImgRef}
                className="aspect-[4/3] rounded-xl overflow-hidden bg-zinc-950 border border-zinc-800 p-5 flex flex-col justify-between text-zinc-100 font-mono will-change-transform"
              >
                <div className="flex items-center justify-between text-[10px] text-zinc-400 border-b border-white/10 pb-2">
                  <span>WORKBENCH // STAGE {PIPELINE_STAGES[activeStageIdx].step} SCHEMATIC</span>
                  <span className="inline-flex items-center gap-1.5 text-emerald-400 font-bold">
                    <span className="w-2 h-2 rounded-full bg-emerald-400" /> ACTIVE
                  </span>
                </div>

                {activeStageIdx === 0 && (
                  <div className="space-y-2.5 text-xs">
                    <div className="text-blue-400 font-bold">// 1. AST Gate + Secret Scrubber</div>
                    <div className="p-2.5 rounded bg-black/50 border border-white/10 text-red-400">
                      - #define DUMMY_API_KEY &quot;TEST_FAKE_PAYROLL_KEY_2026&quot;
                    </div>
                    <div className="p-2.5 rounded bg-black/50 border border-emerald-500/40 text-emerald-300">
                      + #define DUMMY_API_KEY &quot;__REDACTED_SECRET_1__&quot;
                    </div>
                    <div className="text-[11px] text-zinc-400">
                      Unsafe I/O (fopen/socket) → MANUAL STUB REQUIRED
                    </div>
                  </div>
                )}

                {activeStageIdx === 1 && (
                  <div className="space-y-2.5 text-xs">
                    <div className="text-blue-400 font-bold">// 2. Line-Mapped Translation</div>
                    <div className="grid grid-cols-2 gap-2 text-[11px]">
                      <div className="p-2.5 rounded bg-black/50 border border-white/15">
                        <div className="text-zinc-400 mb-1">C (L19)</div>
                        <code>int bonus = (adj / 3) * 100;</code>
                      </div>
                      <div className="p-2.5 rounded bg-black/50 border border-blue-500/40">
                        <div className="text-blue-400 mb-1">Python (L6)</div>
                        <code>bonus = (adj // 3) * 100</code>
                      </div>
                    </div>
                    <div className="text-[11px] text-zinc-400">
                      line_map: {'{ c_lines: [19, 19], py_lines: [6, 6] }'}
                    </div>
                  </div>
                )}

                {activeStageIdx === 2 && (
                  <div className="space-y-2.5 text-xs">
                    <div className="text-blue-400 font-bold">// 3. Differential Oracle + UBSan</div>
                    <div className="p-2.5 rounded bg-black/50 border border-white/10">
                      Input: monthly = 35000, adj = -7
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-[11px]">
                      <div className="p-2 rounded bg-emerald-500/15 border border-emerald-500/50 text-emerald-300">
                        Compiled C: 11800
                      </div>
                      <div className="p-2 rounded bg-red-500/15 border border-red-500/50 text-red-300">
                        Raw Python: 11700 (MISMATCH)
                      </div>
                    </div>
                    <div className="text-[11px] text-amber-400">
                      UBSan: monthly=200000000 → NO RELIABLE ANSWER
                    </div>
                  </div>
                )}

                {activeStageIdx === 3 && (
                  <div className="space-y-2.5 text-xs">
                    <div className="text-blue-400 font-bold">// 4. Bounded Repair (Try 1/3) + Review</div>
                    <div className="p-2.5 rounded bg-black/50 border border-red-500/40 text-red-300">
                      - bonus = (adj // 3) * 100
                    </div>
                    <div className="p-2.5 rounded bg-black/50 border border-emerald-500/50 text-emerald-300">
                      + bonus = int(adj / 3) * 100
                    </div>
                    <div className="text-[11px] text-emerald-300">
                      Oracle re-run: 50/50 MATCH · Ready for Accept / Edit / Reject
                    </div>
                  </div>
                )}

                {activeStageIdx === 4 && (
                  <div className="space-y-2.5 text-xs">
                    <div className="text-blue-400 font-bold">// 5. Ed25519 Signed Proof &amp; .zip</div>
                    <div className="p-2.5 rounded bg-black/50 border border-emerald-500/40 text-[11px] space-y-1">
                      <div>key_id: strawhats-round2-pinned-ed25519</div>
                      <div className="text-emerald-300">1-byte tamper check: TAMPER REJECTED</div>
                    </div>
                    <div className="text-[11px] text-zinc-400">
                      Bundle: modernized.py · regression_suite.py · report.md · manifest.json
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between text-[10px] text-zinc-500 border-t border-white/10 pt-2">
                  <span>Click any stage on the left to inspect</span>
                  <span>PS 01 · VERIMODERN</span>
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between text-xs font-mono">
                <span className="text-zinc-500">ACTIVE STAGE</span>
                <span className="inline-flex items-center gap-1.5 font-bold text-blue-600">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {PIPELINE_STAGES[activeStageIdx].step} · {PIPELINE_STAGES[activeStageIdx].title}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Security & Redaction Stamp Callout */}
      <section id="governance" ref={stampSectionRef} className="py-16 px-6 md:px-10 bg-zinc-50 border-t border-zinc-200">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-4 flex justify-center">
            <div ref={stampImgRef} className="will-change-transform">
              <BlendAsset
                src="/assets/redaction-stamp.png"
                alt="Redaction Stamp"
                className="w-52 h-52 object-contain rounded-2xl border border-zinc-200 bg-white mix-blend-multiply"
              />
            </div>
          </div>
          <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-3 gap-4 text-left">
            <div className="p-5 rounded-2xl bg-white border border-zinc-200">
              <Lock className="w-5 h-5 text-blue-600 mb-2" />
              <h3 className="text-sm font-bold text-zinc-900">Local Secret Scrubbing</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-zinc-600">Keys become <code>__REDACTED_SECRET_1__</code> before Gemini sees code; unmodified C stays local.</p>
            </div>
            <div className="p-5 rounded-2xl bg-white border border-zinc-200">
              <Ban className="w-5 h-5 text-blue-600 mb-2" />
              <h3 className="text-sm font-bold text-zinc-900">Safety Gate</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-zinc-600">Unsafe I/O is flagged <code>MANUAL STUB REQUIRED</code> upfront with zero fake verification.</p>
            </div>
            <div className="p-5 rounded-2xl bg-white border border-zinc-200">
              <ShieldCheck className="w-5 h-5 text-blue-600 mb-2" />
              <h3 className="text-sm font-bold text-zinc-900">Enterprise Roadmap</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-zinc-600">VPC, Vertex AI ZDR, Cloud KMS &amp; AES-256-GCM are planned roadmap controls — not live in this local demo.</p>
            </div>
          </div>
        </div>
      </section>

      <PricingSection onLaunchStudio={onLaunchStudio} />
    </div>
  )
}

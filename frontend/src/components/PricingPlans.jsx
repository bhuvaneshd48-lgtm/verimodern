import React from 'react'
import { Check, Sparkles, Shield, Zap, Building2, X } from 'lucide-react'

const PLANS = [
  {
    id: 'starter',
    name: 'Starter / Dev',
    price: '$0',
    unit: '/mo',
    desc: 'Individual engineers exploring verified C → Python modernization.',
    accent: '#2563EB',
    badge: null,
    badgeStyle: '',
    Icon: Sparkles,
    features: [
      'Limited repos & monthly verified functions',
      'Local secret scrubber before AI calls',
      'Standard differential oracle (50 cases)',
      'Ed25519 manifest integrity export',
    ],
    cta: 'Start Free',
  },
  {
    id: 'pro',
    name: 'Team / Pro',
    price: '$49',
    unit: '/dev/mo',
    desc: 'Continuous PR-level modernization verification for engineering teams.',
    accent: '#2563EB',
    badge: 'POPULAR',
    badgeStyle: 'bg-blue-50 text-blue-700 border-blue-200',
    Icon: Zap,
    features: [
      'Unlimited repos & batch call-graph runs',
      'PR diff verification & CI/CD checks',
      'Real gcov branch coverage reports',
      '3-retry bounded auto-repair loop',
      'Shared proof ledger',
    ],
    cta: 'Upgrade to Pro',
  },
  {
    id: 'pack',
    name: 'Migration Pack',
    price: '$0.10',
    unit: '/verified function',
    desc: 'On-demand burst credits for legacy modernization sprints.',
    accent: '#2563EB',
    badge: 'FLEX',
    badgeStyle: 'bg-zinc-100 text-zinc-700 border-zinc-200',
    Icon: Shield,
    features: [
      'Pay strictly per verified function',
      'No seat minimum during sprint peaks',
      'Full differential fuzzing + gcov branch coverage',
      'Signed manifest bundle download',
    ],
    cta: 'Buy Sprint Credits',
  },
  {
    id: 'enterprise',
    name: 'Enterprise / SI Partner',
    price: 'Custom',
    unit: '',
    desc: 'Air-gapped assurance for regulated banking, telecom, and SI partners.',
    accent: '#2563EB',
    badge: 'AIR-GAPPED',
    badgeStyle: 'bg-zinc-100 text-zinc-700 border-zinc-200',
    Icon: Building2,
    features: [
      'Dedicated VPC / air-gapped Docker runner',
      'Zero source-code retention guarantee',
      'Custom I/O & database stub adapters',
      'KMS-backed Ed25519 manifest signing',
    ],
    cta: 'Contact Sales',
  },
]

export function PricingGrid({ onSelectPlan }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
      {PLANS.map((plan) => {
        const Icon = plan.Icon
        const isPro = plan.id === 'pro'
        return (
          <div
            key={plan.id}
            className={`flex flex-col p-5 rounded-2xl bg-white border transition hover:-translate-y-0.5 ${
              isPro ? 'border-blue-600 ring-1 ring-blue-600/20 shadow-sm' : 'border-zinc-200'
            }`}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="w-9 h-9 rounded-lg bg-zinc-50 border border-zinc-200 flex items-center justify-center">
                <Icon className="w-4 h-4 text-blue-600" />
              </div>
              {plan.badge && (
                <span className={`stamp text-[10px] font-bold px-2 py-0.5 rounded whitespace-nowrap ${plan.badgeStyle}`}>
                  {plan.badge}
                </span>
              )}
            </div>

            <h3 className="text-sm font-bold text-zinc-900">{plan.name}</h3>
            <div className="mt-2 flex items-baseline gap-1 tabular-nums">
              <span className="text-3xl font-mono font-bold text-zinc-900">{plan.price}</span>
              {plan.unit && <span className="text-xs font-mono text-zinc-500">{plan.unit}</span>}
            </div>
            <p className="mt-2 text-xs text-zinc-600 leading-relaxed">{plan.desc}</p>

            <ul className="mt-4 mb-5 flex flex-col gap-2 text-xs text-zinc-700 flex-1">
              {plan.features.map((feat) => (
                <li key={feat} className="flex items-start gap-2">
                  <Check className="w-3.5 h-3.5 shrink-0 mt-0.5 text-blue-600" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>

            <button
              onClick={() => onSelectPlan?.(plan)}
              className={`w-full py-2.5 rounded-xl text-xs font-bold transition whitespace-nowrap ${
                isPro
                  ? 'bg-blue-600 text-white hover:bg-blue-700'
                  : 'bg-zinc-100 text-zinc-900 hover:bg-zinc-900 hover:text-white border border-zinc-200'
              }`}
            >
              {plan.cta}
            </button>
          </div>
        )
      })}
    </div>
  )
}

export function PricingModal({ open, onClose }) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/40 backdrop-blur-sm p-4">
      <div className="w-full max-w-6xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white border border-zinc-200 shadow-xl p-6">
        <div className="flex items-center justify-between mb-5 pb-3 border-b border-zinc-200">
          <div>
            <h2 className="text-xl font-extrabold text-zinc-900">Spec Sheet: Plans &amp; Enterprise</h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Scale from single legacy modules to air-gapped enterprise migrations.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg bg-zinc-50 border border-zinc-200 text-zinc-700 hover:bg-zinc-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <PricingGrid onSelectPlan={() => onClose()} />
      </div>
    </div>
  )
}

export default function PricingSection({ onLaunchStudio }) {
  const [fnCount, setFnCount] = React.useState(250)
  const sprintCost = (fnCount * 0.1).toFixed(2)
  const estHoursSaved = Math.round(fnCount * 0.45)

  return (
    <section id="pricing" className="py-20 px-6 md:px-10 bg-white border-t border-zinc-200">
      <div className="max-w-7xl mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <span className="stamp inline-flex items-center px-3 py-1 rounded bg-blue-50 text-blue-700 border-blue-200 text-[11px] font-bold mb-3">
            PRICING &amp; SPEC SHEETS
          </span>
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-zinc-900">
            Built for devs, teams, and regulated migrations
          </h2>
          <p className="mt-2.5 text-sm text-zinc-600">
            Start locally with zero retention, or deploy an air-gapped VPC oracle with KMS-backed Ed25519 signing.
          </p>
        </div>

        {/* Interactive Sprint Estimator */}
        <div className="max-w-3xl mx-auto mb-10 p-5 rounded-2xl bg-zinc-50 border border-zinc-200">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <span className="text-xs font-bold text-zinc-900 uppercase tracking-wide font-mono">
              Sprint Estimator
            </span>
            <span className="text-xs font-mono font-bold text-blue-600 tabular-nums">
              {fnCount.toLocaleString()} legacy functions
            </span>
          </div>
          <input
            type="range"
            min={50}
            max={2000}
            step={50}
            value={fnCount}
            onChange={(e) => setFnCount(Number(e.target.value))}
            className="w-full accent-blue-600 cursor-pointer"
          />
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs tabular-nums">
            <div className="p-3 rounded-xl bg-white border border-zinc-200">
              <div className="text-[10px] font-mono text-zinc-500">PACK ($0.10/FN)</div>
              <div className="text-lg font-mono font-bold text-zinc-900 mt-0.5">${sprintCost}</div>
            </div>
            <div className="p-3 rounded-xl bg-white border border-zinc-200">
              <div className="text-[10px] font-mono text-zinc-500">EST. HOURS SAVED</div>
              <div className="text-lg font-mono font-bold text-zinc-900 mt-0.5">~{estHoursSaved} hrs</div>
            </div>
            <div className="p-3 rounded-xl bg-white border border-zinc-200">
              <div className="text-[10px] font-mono text-zinc-500">RECOMMENDED</div>
              <div className="text-lg font-mono font-bold text-blue-600 mt-0.5">
                {fnCount <= 100 ? 'Starter' : fnCount <= 800 ? 'Migration Pack' : 'Enterprise'}
              </div>
            </div>
          </div>
        </div>

        <PricingGrid onSelectPlan={onLaunchStudio} />
      </div>
    </section>
  )
}

import React, { useState } from 'react'
import { ShieldCheck, ShieldAlert, Lock, FlaskConical, Sparkles, Ban } from 'lucide-react'

const STATE_CONFIG = {
  IDLE: {
    label: 'IDLE',
    caption: 'Bench ready — drop a legacy C module or select a sample to verify.',
    image: '/assets/mochi_idle_warm.jpg',
    video: '/assets/mochi_idle_warm_loop.mp4',
    led: '#78716C',
    stamp: 'bg-[#EAE4D7] text-[#1C1917] border-[#1C1917]',
    Icon: Sparkles,
  },
  SCRUBBING: {
    label: 'SCRUBBING',
    caption: 'Local secrets redacted before AI translation. Original C stays local.',
    image: '/assets/mochi_scrub.png',
    video: '/assets/mochi_tail_progress.mp4',
    led: '#D97706',
    stamp: 'bg-[#FEF3C7] text-[#92400E] border-[#92400E]',
    Icon: Lock,
  },
  TESTING: {
    label: 'TESTING',
    caption: 'Running 50+ contract-guided inputs across compiled C and Python 3...',
    image: '/assets/mochi_scrub.png',
    video: '/assets/mochi_tail_progress.mp4',
    led: '#1D4ED8',
    stamp: 'bg-[#DBEAFE] text-[#1E40AF] border-[#1E40AF]',
    Icon: FlaskConical,
  },
  MISMATCH: {
    label: 'MISMATCH',
    caption: 'Semantic divergence caught by C oracle! Bounded repair loop triggered.',
    image: '/assets/mochi_alert.png',
    video: '/assets/mochi_idle_loop.mp4',
    led: '#DC2626',
    stamp: 'bg-[#FEE2E2] text-[#991B1B] border-[#991B1B]',
    Icon: ShieldAlert,
  },
  VERIFIED: {
    label: 'VERIFIED',
    caption: '50/50 parity confirmed & sealed with Ed25519 integrity signature.',
    image: '/assets/mochi_verified.png',
    video: '/assets/mochi_tail_progress.mp4',
    led: '#059669',
    stamp: 'bg-[#D1FAE5] text-[#065F46] border-[#065F46]',
    Icon: ShieldCheck,
  },
  MANUAL_STUB: {
    label: 'MANUAL STUB',
    caption: 'Side-effecting I/O or network calls quarantined by AST security gate.',
    image: '/assets/mochi_alert.png',
    video: '/assets/mochi_idle_loop.mp4',
    led: '#6D28D9',
    stamp: 'bg-[#EDE9FE] text-[#5B21B6] border-[#5B21B6]',
    Icon: Ban,
  },
}

export default function MochiCompanion({ state = 'IDLE', captionOverride = null, compact = false }) {
  const [failedImages, setFailedImages] = useState({})
  const cfg = STATE_CONFIG[state] || STATE_CONFIG.IDLE
  const Icon = cfg.Icon
  const useFallbackVideo = Boolean(failedImages[cfg.image])

  return (
    <div className="rounded-xl bg-[#FAF8F3] border-[1.5px] border-[#1C1917] shadow-tactile overflow-hidden">
      {/* Recessed Dark Test-Bench Monitor Bezel */}
      <div className="bg-[#1C1917] p-2 pb-1.5">
        <div className="flex items-center justify-between px-1 pb-1.5">
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[#44403C]" />
            <span className="text-[9px] font-mono uppercase tracking-widest text-[#A8A29E]">
              MOCHI-CRT // MONITOR 01
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span
              className="w-2 h-2 rounded-full animate-subtle-pulse"
              style={{ backgroundColor: cfg.led, boxShadow: `0 0 8px ${cfg.led}` }}
            />
            <span className="w-1.5 h-1.5 rounded-full bg-[#44403C]" />
          </div>
        </div>

        <div className={`relative ${compact ? 'h-32' : 'h-40'} rounded-md overflow-hidden bg-[#141413] border border-[#292524]`}>
          {!useFallbackVideo ? (
            <img
              src={cfg.image}
              alt={`Mochi ${cfg.label}`}
              onError={() => setFailedImages((prev) => ({ ...prev, [cfg.image]: true }))}
              className="w-full h-full object-cover object-center"
            />
          ) : (
            <video
              key={cfg.video + state}
              src={cfg.video}
              autoPlay
              loop
              muted
              playsInline
              className="w-full h-full object-cover object-center"
            />
          )}
        </div>
      </div>

      {/* Warm Paper Caption & Inspection Stamp */}
      <div className="px-3 py-2.5 bg-[#FAF8F3]">
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <span
            className={`stamp inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold whitespace-nowrap ${cfg.stamp}`}
          >
            <Icon className="w-3 h-3" />
            {cfg.label}
          </span>
          <span className="text-[10px] font-mono text-[#57534E]">UNIT: MOCHI</span>
        </div>
        <p className="text-[11px] leading-relaxed text-[#1C1917]/90">
          {captionOverride || cfg.caption}
        </p>
      </div>
    </div>
  )
}

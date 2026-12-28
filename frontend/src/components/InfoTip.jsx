import React, { useState } from 'react'
import { HelpCircle } from 'lucide-react'

/**
 * Accessible tooltip: hover/focus on desktop, tappable `?` toggle popover on mobile/touch.
 */
export default function InfoTip({ label, text }) {
  const [open, setOpen] = useState(false)

  return (
    <span className="relative inline-flex items-center">
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-mono text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 border border-transparent focus:border-zinc-300 transition"
      >
        <HelpCircle className="w-3.5 h-3.5" />
        <span className="sm:hidden">Info</span>
      </button>
      {open && (
        <div
          role="tooltip"
          className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-50 w-60 p-2.5 rounded-lg bg-zinc-900 text-white text-[11px] leading-relaxed shadow-lg border border-zinc-700"
        >
          {text}
        </div>
      )}
    </span>
  )
}

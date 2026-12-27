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
        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-mono text-[#1F2421]/70 hover:text-[#1F2421] hover:bg-[#EAE4D7] border border-transparent focus:border-[#1F2421] transition"
      >
        <HelpCircle className="w-3.5 h-3.5" />
        <span className="sm:hidden">Info</span>
      </button>
      {open && (
        <div
          role="tooltip"
          className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-50 w-60 p-2.5 rounded-lg bg-[#1F2421] text-[#F5EFE4] text-[11px] leading-relaxed shadow-tactile border border-[#B08D57]"
        >
          {text}
        </div>
      )}
    </span>
  )
}

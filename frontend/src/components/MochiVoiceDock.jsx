import React, { useEffect, useRef, useState } from 'react'
import {
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  MessageSquareText,
  X,
  Send,
  Sparkles,
} from 'lucide-react'

const QUICK_COMMANDS = [
  'Select payroll tax',
  'Select ledger modulo',
  'Select legacy IO audit',
  'Explain the bug',
  'Explain proof and limits',
  'Run custom input',
  'Verify proof',
]

function buildGroundedExplanation(query, moduleData) {
  const q = query.toLowerCase()
  if (!moduleData) {
    return 'VeriModern scrubs secrets locally, compiles unmodified legacy C with gcc coverage, runs 50+ differential checks against Python 3, auto-repairs mismatches, and signs an Ed25519 proof.'
  }
  const modName = moduleData.module
  const status = moduleData.status
  const gcov = moduleData.gcov_pct ?? 0
  const pass = moduleData.pass_count ?? 0
  const total = moduleData.total_tests ?? 0
  const ce = moduleData.counterexample

  if (q.includes('proof') || q.includes('limit') || q.includes('uncertaint') || q.includes('boundar')) {
    return `For ${modName}, the Ed25519 signature proves integrity of this exact code, inputs, and test log since verification. Correctness evidence comes from ${pass}/${total} differential tests, ${gcov}% gcov coverage, and our 18/20 mutation kill rate — NOT universal mathematical equivalence.`
  }

  if (q.includes('bug') || q.includes('fail') || q.includes('mismatch') || q.includes('why')) {
    if (status === 'MANUAL_STUB_REQUIRED') {
      const calls = (moduleData.functions?.[0]?.side_effects || []).map((s) => s.call).join(', ')
      return `${modName} was stopped by the AST security gate before calling Gemini because it contains side-effecting calls: ${calls || 'external I/O'}. It is flagged MANUAL STUB REQUIRED.`
    }
    if (ce) {
      return `In ${modName}, ${ce.diagnosis} Input ${JSON.stringify(ce.inputs)} gave C output ${ce.c_output} versus Pass@1 Python ${ce.python_output_before_repair}, repaired to ${ce.python_output_after_repair}.`
    }
    return `${modName} currently shows ${pass}/${total} tests passing with ${gcov}% gcov coverage and no unresolved counterexample.`
  }

  return `Active module is ${modName} (${status}, ${pass}/${total} passed, ${gcov}% gcov). Try asking to explain the bug, explain proof and limits, run custom input, or verify proof.`
}

export default function MochiVoiceDock({ moduleData, onCommandAction }) {
  const [open, setOpen] = useState(false)
  const [listening, setListening] = useState(false)
  const [autoSpeak, setAutoSpeak] = useState(true)
  const [textInput, setTextInput] = useState('')
  const [statusMsg, setStatusMsg] = useState('Ready — tap mic or pick a quick command.')
  const [transcript, setTranscript] = useState([])
  const [speechSupported, setSpeechSupported] = useState(true)
  const recognitionRef = useRef(null)

  useEffect(() => {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SpeechRec) {
      setSpeechSupported(false)
      setStatusMsg('Speech API unavailable — use text or chips below.')
    }
    return () => {
      try {
        recognitionRef.current?.stop()
        window.speechSynthesis?.cancel()
      } catch {
        // ignore
      }
    }
  }, [])

  const speak = (text) => {
    if (!autoSpeak || typeof window === 'undefined' || !('speechSynthesis' in window)) return
    try {
      window.speechSynthesis.cancel()
      const utter = new SpeechSynthesisUtterance(text)
      utter.rate = 1.05
      utter.pitch = 1.05
      window.speechSynthesis.speak(utter)
    } catch {
      // ignore
    }
  }

  const executeCommand = (rawText) => {
    const cmd = (rawText || '').trim()
    if (!cmd) return
    const q = cmd.toLowerCase()
    let reply = ''

    if (q.includes('payroll')) {
      onCommandAction?.({ type: 'select_sample', sample: 'payroll_tax.c' })
      reply = 'Opening payroll_tax.c in the Verification Studio.'
    } else if (q.includes('ledger') || q.includes('modulo')) {
      onCommandAction?.({ type: 'select_sample', sample: 'ledger_modulo.c' })
      reply = 'Opening ledger_modulo.c in the Verification Studio.'
    } else if (q.includes('legacy') || q.includes('audit') || q.includes('io')) {
      onCommandAction?.({ type: 'select_sample', sample: 'legacy_io_audit.c' })
      reply = 'Opening legacy_io_audit.c — quarantined as MANUAL STUB REQUIRED.'
    } else if (q.includes('run custom') || q.includes('custom input')) {
      onCommandAction?.({ type: 'run_custom' })
      reply = 'Running your custom input side-by-side through compiled C and Python 3.'
    } else if (q.includes('tamper')) {
      onCommandAction?.({ type: 'tamper_proof' })
      reply = 'Flipping 1 byte in the manifest to verify tamper detection.'
    } else if (q.includes('verify proof') || q.includes('verify manifest')) {
      onCommandAction?.({ type: 'verify_proof' })
      reply = 'Verifying Ed25519 manifest signature against the pinned public key.'
    } else {
      reply = buildGroundedExplanation(cmd, moduleData)
    }

    setTranscript((prev) => [...prev.slice(-5), { role: 'user', text: cmd }, { role: 'mochi', text: reply }])
    setStatusMsg('Command executed.')
    speak(reply)
  }

  const toggleMic = () => {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SpeechRec) {
      setStatusMsg('Speech recognition unsupported here — use chips or text input.')
      return
    }
    if (listening) {
      try {
        recognitionRef.current?.stop()
      } catch {
        // ignore
      }
      setListening(false)
      setStatusMsg('Mic paused.')
      return
    }

    try {
      const rec = new SpeechRec()
      rec.lang = 'en-US'
      rec.interimResults = false
      rec.maxAlternatives = 1
      rec.onstart = () => {
        setListening(true)
        setStatusMsg('Listening for command...')
      }
      rec.onresult = (event) => {
        const spoken = event.results?.[0]?.[0]?.transcript || ''
        if (spoken) executeCommand(spoken)
      }
      rec.onerror = (event) => {
        setListening(false)
        setStatusMsg(
          event.error === 'not-allowed'
            ? 'Mic permission denied — use quick chips or text.'
            : `Voice notice (${event.error}) — use quick chips or text.`
        )
      }
      rec.onend = () => setListening(false)
      recognitionRef.current = rec
      rec.start()
    } catch {
      setListening(false)
      setStatusMsg('Could not start mic — use quick chips or text.')
    }
  }

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col items-end gap-2">
      {open && (
        <div className="w-[330px] max-w-[92vw] rounded-xl bg-[#FAF8F3] border-[1.5px] border-[#1C1917] shadow-tactile-lg overflow-hidden">
          <div className="px-3.5 py-2.5 border-b-[1.5px] border-[#1C1917] flex items-center justify-between bg-[#EAE4D7]">
            <div className="flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 text-[#1D4ED8]" />
              <span className="text-xs font-bold text-[#1C1917]">Mochi Voice Assistant</span>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={() => {
                  if (autoSpeak) window.speechSynthesis?.cancel()
                  setAutoSpeak((v) => !v)
                }}
                className="p-1 rounded hover:bg-[#FAF8F3] text-[#57534E]"
                title={autoSpeak ? 'Mute voice output' : 'Enable voice output'}
              >
                {autoSpeak ? <Volume2 className="w-3.5 h-3.5 text-[#059669]" /> : <VolumeX className="w-3.5 h-3.5" />}
              </button>
              <button
                onClick={() => setOpen(false)}
                className="p-1 rounded hover:bg-[#FAF8F3] text-[#1C1917]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="p-3 flex flex-col gap-2.5">
            <div className="text-[11px] font-mono text-[#57534E] flex items-center gap-1.5">
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  listening ? 'bg-[#DC2626] animate-pulse' : 'bg-[#059669]'
                }`}
              />
              <span className="truncate">{statusMsg}</span>
            </div>

            {transcript.length > 0 && (
              <div className="max-h-36 overflow-y-auto flex flex-col gap-1.5 p-2 rounded-lg bg-[#EAE4D7] border-[1.5px] border-[#1C1917]">
                {transcript.map((item, idx) => (
                  <div
                    key={idx}
                    className={`text-[11px] leading-relaxed ${
                      item.role === 'user' ? 'text-[#1D4ED8] font-mono font-bold text-right' : 'text-[#1C1917]'
                    }`}
                  >
                    {item.role === 'mochi' ? `Mochi: ${item.text}` : item.text}
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap gap-1">
              {QUICK_COMMANDS.map((cmd) => (
                <button
                  key={cmd}
                  onClick={() => executeCommand(cmd)}
                  className="px-2 py-1 rounded bg-[#EAE4D7] border border-[#1C1917] text-[10px] font-mono font-medium text-[#1C1917] hover:bg-[#DBEAFE] hover:text-[#1E40AF] whitespace-nowrap transition"
                >
                  {cmd}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault()
                executeCommand(textInput)
                setTextInput('')
              }}
              className="flex items-center gap-1.5"
            >
              <button
                type="button"
                onClick={toggleMic}
                disabled={!speechSupported}
                className={`p-2 rounded-lg border-[1.5px] border-[#1C1917] shrink-0 transition ${
                  listening
                    ? 'bg-[#FEE2E2] text-[#991B1B]'
                    : 'bg-[#EAE4D7] text-[#1D4ED8] disabled:opacity-40'
                }`}
              >
                {listening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
              </button>
              <input
                type="text"
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder="Ask Mochi or run a command..."
                className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-[#FAF8F3] border-[1.5px] border-[#1C1917] text-xs text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/40"
              />
              <button
                type="submit"
                className="p-2 rounded-lg bg-[#1D4ED8] text-white border-[1.5px] border-[#1C1917] shadow-tactile-sm shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        </div>
      )}

      <button
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#1C1917] hover:bg-[#1D4ED8] text-[#FAF8F3] border-[1.5px] border-[#1C1917] shadow-tactile text-xs font-bold whitespace-nowrap transition"
      >
        <MessageSquareText className="w-4 h-4" />
        <span>Ask Mochi</span>
      </button>
    </div>
  )
}

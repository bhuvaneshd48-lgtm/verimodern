import React, { useState } from 'react'
import { X, Terminal, GitPullRequest, Code2, Copy, Check } from 'lucide-react'

const CLI_SNIPPET = `# Verify changed legacy C modules and emit Ed25519 manifest
verimodern verify ./samples --mode differential --min-cases 50 --strict

# Verify signature against pinned public key (rejects 1-byte tamper)
verimodern proof check ./payroll_tax.c.manifest.json --pubkey keys/ed25519_pub.pem`

const CI_SNIPPET = `name: VeriModern PR Gate
on: [pull_request]

jobs:
  verify-modernization:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Run Differential Oracle
        env:
          GEMINI_API_KEY: \${{ secrets.GEMINI_API_KEY }}
        run: |
          python -m pip install -r backend/requirements.txt
          verimodern verify --changed-only --fail-on-stub --save-manifest proof.json`

const VSCODE_PREVIEW = `// payroll_tax.c  [VeriModern Inline Gate]
// ! Line 11: DUMMY_API_KEY scrubbed locally -> __REDACTED_SECRET_1__
double compute_annual_tax(double gross_salary, int regime_code) {
    // OK 50/50 Differential Parity | Mutation Kill: 18/20 | Ed25519: VALID
    // ~ Auto-Fixed (Try 1/3): round() -> math.floor(x + 0.5)
    return floor((raw_tax + surcharge) + 0.5);
}`

function CopyBlock({ title, code, Icon }) {
  const [copied, setCopied] = useState(false)
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <div className="rounded-xl bg-[#FAF8F3] border-[1.5px] border-[#1C1917] shadow-tactile overflow-hidden">
      <div className="px-3.5 py-2.5 border-b-[1.5px] border-[#1C1917] bg-[#EAE4D7] flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs font-bold text-[#1C1917]">
          <Icon className="w-3.5 h-3.5 text-[#1D4ED8]" />
          {title}
        </div>
        <button
          onClick={handleCopy}
          className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#FAF8F3] border-[1.5px] border-[#1C1917] text-[10px] font-mono font-bold text-[#1C1917] whitespace-nowrap"
        >
          {copied ? <Check className="w-3 h-3 text-[#059669]" /> : <Copy className="w-3 h-3" />}
          {copied ? 'COPIED' : 'COPY'}
        </button>
      </div>
      <pre className="p-3.5 text-[11px] font-mono text-[#1C1917] overflow-x-auto leading-relaxed bg-[#FAF8F3]">
        {code}
      </pre>
    </div>
  )
}

export default function DevWorkflowDrawer({ open, onClose }) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#1C1917]/55 backdrop-blur-sm">
      <div className="w-full max-w-xl h-full bg-[#F3EFE6] border-l-2 border-[#1C1917] flex flex-col shadow-2xl">
        <div className="px-5 py-4 border-b-[1.5px] border-[#1C1917] bg-[#EAE4D7] flex items-center justify-between">
          <div>
            <h2 className="text-sm font-extrabold text-[#1C1917]">Developer Workflow & CI/CD</h2>
            <p className="text-[11px] text-[#57534E] mt-0.5">
              Drop VeriModern directly into your terminal, pull requests, and editor.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-[#FAF8F3] border-[1.5px] border-[#1C1917] text-[#1C1917] shadow-tactile-sm"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-4">
          <CopyBlock title="CLI — verimodern verify" code={CLI_SNIPPET} Icon={Terminal} />
          <CopyBlock title="CI/CD — GitHub Actions PR Check" code={CI_SNIPPET} Icon={GitPullRequest} />
          <CopyBlock title="VS Code Inline Verification Preview" code={VSCODE_PREVIEW} Icon={Code2} />
        </div>
      </div>
    </div>
  )
}

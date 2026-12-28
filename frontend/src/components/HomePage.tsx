import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  Lock,
  Cpu,
  ShieldCheck,
  Terminal,
  Sparkles,
  FileCode2,
} from 'lucide-react';
import { DifferentialCore3D } from './DifferentialCore3D';

interface HomePageProps {
  onOpenWorkspace: () => void;
  onLoadPayrollDemo: () => void;
}

const PIPELINE_STEPS = [
  {
    index: '01',
    title: 'Local Secret Scrubber',
    detail: 'AST redaction before any AI call',
    icon: Lock,
    accent: 'text-[#C27803] bg-[#FDF3E1] border-[#C27803]/30',
  },
  {
    index: '02',
    title: 'Gemini Translation',
    detail: 'Structured Python 3 + line map',
    icon: FileCode2,
    accent: 'text-[#16805C] bg-[#E6F4EE] border-[#16805C]/30',
  },
  {
    index: '03',
    title: 'Docker C vs Python Oracle',
    detail: '50+ inputs • real gcc & gcov',
    icon: Cpu,
    accent: 'text-[#141517] bg-[#F3EFE4] border-[#B5945B]/40',
  },
  {
    index: '04',
    title: 'Ed25519 Signed Proof',
    detail: 'SHA-256 tamper-evident manifest',
    icon: ShieldCheck,
    accent: 'text-[#16805C] bg-[#E6F4EE] border-[#16805C]/30',
  },
];

const BENTO_FEATURES = [
  {
    icon: Lock,
    title: 'Zero-Leak Security',
    description:
      'Credentials and API keys are stripped locally via AST analysis before translation. The unmodified C source never leaves your zero-network sandbox.',
    meta: 'AST Scrubber • --network=none',
  },
  {
    icon: Cpu,
    title: 'Real Binary Proof',
    description:
      'Every function compiles with gcc -O0 --coverage and executes 50+ boundary and random vectors side-by-side against Python 3 to catch rounding and modulo bugs.',
    meta: 'gcc Oracle • gcov Branches',
  },
  {
    icon: ShieldCheck,
    title: 'Tamper-Evident Audit',
    description:
      'Artifacts, test vectors, and coverage reports are hashed with SHA-256 and signed with Ed25519. Flipping a single byte invalidates the certificate.',
    meta: 'Ed25519 • Pinned Public Key',
  },
];

const SPRING_CONFIG = { type: 'spring' as const, stiffness: 260, damping: 24 };

export const HomePage: React.FC<HomePageProps> = ({
  onOpenWorkspace,
  onLoadPayrollDemo,
}) => {
  const prefersReduced = useReducedMotion();

  return (
    <div className="flex-1 min-h-0 overflow-y-auto studio-scroll analog-lab-bg">
      <div className="max-w-[1140px] mx-auto px-6 md:px-8 py-12 flex flex-col gap-14">
        {/* Split-Stage Hero */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center pt-2">
          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={SPRING_CONFIG}
            className="lg:col-span-7 space-y-6"
          >
            <div className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-full border border-[#DCD6C8] bg-[#FAF8F3] shadow-sm font-mono text-[11px] tracking-[0.06em] uppercase text-[#5A5B5F]">
              <span className="w-2 h-2 rounded-full bg-[#16805C] animate-pulse" />
              <span>Mochi verified • 50/50 oracle ready</span>
            </div>

            <div className="space-y-4">
              <h1 className="text-[40px] md:text-[48px] leading-[1.06] font-semibold tracking-[-0.03em] text-[#141517]">
                Never let AI grade its own homework.
              </h1>
              <p className="text-[16px] leading-[1.6] text-[#5A5B5F] max-w-[600px]">
                Compile unmodified legacy C against modernized Python 3 inside a
                zero-network Docker sandbox, auto-repair edge-case bugs, and
                export an Ed25519-signed proof.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <motion.button
                whileHover={prefersReduced ? undefined : { y: -1 }}
                whileTap={prefersReduced ? undefined : { scale: 0.98 }}
                transition={SPRING_CONFIG}
                type="button"
                onClick={onOpenWorkspace}
                className="h-[42px] px-5 rounded-lg bg-[#141517] hover:bg-[#2A2C30] text-[#FAF8F3] text-[13px] font-medium inline-flex items-center gap-2 shadow-sm transition-colors"
              >
                <span>Open Workspace</span>
                <ArrowRight className="w-4 h-4" />
              </motion.button>

              <motion.button
                whileHover={prefersReduced ? undefined : { y: -1 }}
                whileTap={prefersReduced ? undefined : { scale: 0.98 }}
                transition={SPRING_CONFIG}
                type="button"
                onClick={onLoadPayrollDemo}
                className="h-[42px] px-5 rounded-lg bg-[#FAF8F3] hover:bg-[#F3EFE4] text-[#141517] border border-[#DCD6C8] text-[13px] font-medium inline-flex items-center gap-2 shadow-sm transition-colors"
              >
                <Terminal className="w-4 h-4 text-[#16805C]" />
                <span>Load Payroll Tax Demo</span>
              </motion.button>
            </div>
          </motion.div>

          <motion.div
            initial={prefersReduced ? false : { opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ ...SPRING_CONFIG, delay: 0.08 }}
            className="lg:col-span-5"
          >
            <DifferentialCore3D />
          </motion.div>
        </section>

        {/* 01-04 Pipeline Stage Cards */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#5A5B5F]">
              4-Stage Differential Verification Pipeline
            </span>
            <span className="font-mono text-[11px] text-[#16805C] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              Warm Analog Lab
            </span>
          </div>

          <div className="relative grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div
              aria-hidden="true"
              className="hidden lg:block absolute top-9 left-8 right-8 h-[2px] bg-[#DCD6C8]/70 overflow-hidden rounded-full pointer-events-none"
            >
              <motion.div
                initial={prefersReduced ? false : { x: '-100%' }}
                animate={prefersReduced ? undefined : { x: '100%' }}
                transition={{ repeat: Infinity, duration: 2.8, ease: 'easeInOut' }}
                className="h-full w-1/3 bg-gradient-to-r from-transparent via-[#16805C] to-transparent"
              />
            </div>

            {PIPELINE_STEPS.map((step, idx) => {
              const Icon = step.icon;
              return (
                <motion.div
                  key={step.index}
                  initial={prefersReduced ? false : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ ...SPRING_CONFIG, delay: idx * 0.06 }}
                  whileHover={prefersReduced ? undefined : { y: -4, scale: 1.01 }}
                  className="group relative rounded-xl border border-[#DCD6C8] bg-[#FAF8F3] p-5 shadow-sm hover:shadow-md hover:border-[#B5945B]/60 transition-all"
                >
                  <div className="flex items-center justify-between mb-4">
                    <span className="font-mono text-[11px] font-semibold tracking-wider text-[#B5945B]">
                      STAGE {step.index}
                    </span>
                    <div
                      className={`w-8 h-8 rounded-lg border flex items-center justify-center ${step.accent}`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                  </div>
                  <h3 className="text-[14px] font-semibold text-[#141517] mb-1">
                    {step.title}
                  </h3>
                  <p className="text-[12px] text-[#5A5B5F] leading-relaxed">
                    {step.detail}
                  </p>
                </motion.div>
              );
            })}
          </div>
        </section>

        {/* Bottom Trust Feature Cards */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-5 pb-6">
          {BENTO_FEATURES.map((feat, idx) => {
            const Icon = feat.icon;
            return (
              <motion.div
                key={feat.title}
                initial={prefersReduced ? false : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ ...SPRING_CONFIG, delay: 0.15 + idx * 0.07 }}
                whileHover={prefersReduced ? undefined : { y: -3 }}
                className="rounded-xl border border-[#DCD6C8] bg-[#FAF8F3] p-6 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="w-9 h-9 rounded-lg border border-[#DCD6C8] bg-[#F3EFE4] flex items-center justify-center text-[#16805C]">
                    <Icon className="w-4 h-4" />
                  </div>
                  <h3 className="text-[15px] font-semibold text-[#141517]">
                    {feat.title}
                  </h3>
                  <p className="text-[13px] text-[#5A5B5F] leading-relaxed">
                    {feat.description}
                  </p>
                </div>
                <div className="pt-3 border-t border-[#DCD6C8]/70 font-mono text-[11px] text-[#78797E]">
                  {feat.meta}
                </div>
              </motion.div>
            );
          })}
        </section>
      </div>
    </div>
  );
};

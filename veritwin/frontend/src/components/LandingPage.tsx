import React, { useEffect, useRef } from 'react';
import { ArrowRight } from 'lucide-react';

interface LandingPageProps {
  onEnterWorkbench: () => void;
}

interface ChaosDot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  lane: 0 | 1;
  streamX: number;
  driftOffset: number;
  state: 'normal' | 'drift' | 'repaired';
  stateTimer: number;
}

export const LandingPage: React.FC<LandingPageProps> = ({ onEnterWorkbench }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    // 45 left chaos dots
    const chaosDots: ChaosDot[] = Array.from({ length: 45 }, (_, i) => ({
      x: Math.random() * width * 0.4,
      y: 80 + Math.random() * Math.max(200, height - 180),
      vx: (Math.random() - 0.5) * 0.7 + 0.35,
      vy: (Math.random() - 0.5) * 0.7,
      r: 2 + (i % 2) * 0.8,
      lane: (i % 2) as 0 | 1,
      streamX: width * 0.56 + ((i % 16) / 16) * (width * 0.42),
      driftOffset: 0,
      state: 'normal',
      stateTimer: 0,
    }));

    // Parallel right-zone parity dots (two synchronized streams)
    const parityDots: ChaosDot[] = Array.from({ length: 24 }, (_, i) => {
      const lane = (i % 2) as 0 | 1;
      const col = Math.floor(i / 2);
      return {
        x: width * 0.56 + col * ((width * 0.4) / 12),
        y: height * (lane === 0 ? 0.36 : 0.64),
        vx: 0.55,
        vy: 0,
        r: 2.5,
        lane,
        streamX: 0,
        driftOffset: 0,
        state: 'normal',
        stateTimer: 0,
      };
    });

    let gatePulseY = 0;
    let repairCountdown = 180; // ~3s at 60fps
    let activeRepairIdx = 4;
    let arcProgress = 0;
    let rafId = 0;

    const draw = () => {
      rafId = requestAnimationFrame(draw);
      if (document.visibilityState === 'hidden') return;

      ctx.clearRect(0, 0, width, height);

      const gateX = width * 0.5;
      const lane0Y = height * 0.36;
      const lane1Y = height * 0.64;

      // Subtle center verification gate dashed hairline
      ctx.save();
      ctx.setLineDash([4, 5]);
      ctx.strokeStyle = '#D4D4D0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(gateX, 56);
      ctx.lineTo(gateX, height - 64);
      ctx.stroke();
      ctx.restore();

      // Slow Blueprint Cobalt scan pulse on center gate
      if (!prefersReduced) {
        gatePulseY = (gatePulseY + 1.4) % (height - 120);
      }
      const pulseGrad = ctx.createLinearGradient(0, 56 + gatePulseY - 28, 0, 56 + gatePulseY + 28);
      pulseGrad.addColorStop(0, 'rgba(29, 78, 216, 0)');
      pulseGrad.addColorStop(0.5, 'rgba(29, 78, 216, 0.55)');
      pulseGrad.addColorStop(1, 'rgba(29, 78, 216, 0)');
      ctx.strokeStyle = pulseGrad;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(gateX, Math.max(56, 56 + gatePulseY - 28));
      ctx.lineTo(gateX, Math.min(height - 64, 56 + gatePulseY + 28));
      ctx.stroke();

      // Left Zone: Chaos dots + tangled 1px connections
      for (let i = 0; i < chaosDots.length; i++) {
        const d = chaosDots[i];
        if (!prefersReduced) {
          d.x += d.vx;
          d.y += d.vy;
          if (d.x > gateX - 18) d.x = 12;
          if (d.x < 8) d.x = gateX - 24;
          if (d.y < 76 || d.y > height - 92) d.vy *= -1;
        }

        for (let j = i + 1; j < chaosDots.length; j++) {
          const d2 = chaosDots[j];
          const dx = d.x - d2.x;
          const dy = d.y - d2.y;
          if (dx * dx + dy * dy < 6400) {
            ctx.strokeStyle = 'rgba(17, 17, 17, 0.06)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(d.x, d.y);
            ctx.lineTo(d2.x, d2.y);
            ctx.stroke();
          }
        }

        ctx.fillStyle = '#9CA3AF';
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Right Zone: Two synchronized horizontal streams + Drift/Repair micro-animation
      if (!prefersReduced) {
        repairCountdown -= 1;
        if (repairCountdown <= 0) {
          activeRepairIdx = (activeRepairIdx + 5) % parityDots.length;
          parityDots[activeRepairIdx].state = 'drift';
          parityDots[activeRepairIdx].stateTimer = 110;
          parityDots[activeRepairIdx].driftOffset = parityDots[activeRepairIdx].lane === 0 ? -24 : 24;
          arcProgress = 0;
          repairCountdown = 210;
        }
      }

      // Draw crisp horizontal rails on right
      ctx.strokeStyle = 'rgba(17, 17, 17, 0.07)';
      ctx.lineWidth = 1;
      [lane0Y, lane1Y].forEach((ly) => {
        ctx.beginPath();
        ctx.moveTo(gateX + 24, ly);
        ctx.lineTo(width - 24, ly);
        ctx.stroke();
      });

      for (let i = 0; i < parityDots.length; i++) {
        const p = parityDots[i];
        const baseY = p.lane === 0 ? lane0Y : lane1Y;

        if (!prefersReduced) {
          p.x += p.vx;
          if (p.x > width - 20) p.x = gateX + 28;
        }

        if (p.state === 'drift') {
          p.stateTimer -= 1;
          arcProgress = Math.min(1, arcProgress + 0.03);

          // Cobalt repair arc from gateX to drifting dot
          const curY = baseY + p.driftOffset * (1 - Math.max(0, (arcProgress - 0.55) * 2.2));
          ctx.strokeStyle = 'rgba(29, 78, 216, 0.55)';
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.moveTo(gateX, baseY);
          ctx.quadraticCurveTo((gateX + p.x) * 0.5, baseY - 38, p.x, curY);
          ctx.stroke();

          ctx.fillStyle = arcProgress < 0.75 ? '#DC2626' : '#059669';
          ctx.beginPath();
          ctx.arc(p.x, curY, 3.8, 0, Math.PI * 2);
          ctx.fill();

          if (p.stateTimer <= 0) {
            p.state = 'repaired';
            p.stateTimer = 45;
            p.driftOffset = 0;
          }
        } else if (p.state === 'repaired') {
          p.stateTimer -= 1;
          ctx.fillStyle = '#059669';
          ctx.beginPath();
          ctx.arc(p.x, baseY, 3.2, 0, Math.PI * 2);
          ctx.fill();
          if (p.stateTimer <= 0) p.state = 'normal';
        } else {
          ctx.fillStyle = '#71717A';
          ctx.beginPath();
          ctx.arc(p.x, baseY, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    draw();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div className="h-screen w-screen overflow-hidden relative bg-[#F9F9F8] text-[#111111] flex flex-col justify-between select-none">
      {/* Live Chaos-to-Parity Canvas Layer */}
      <canvas ref={canvasRef} className="absolute inset-0 pointer-events-none z-0" aria-hidden="true" />

      {/* Center legibility scrim (attenuates middle 40% softly) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-[25%] right-[25%] z-0 bg-gradient-to-r from-transparent via-[#F9F9F8]/80 to-transparent"
      />

      {/* Top Bar Corners */}
      <header className="relative z-10 h-14 px-6 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect x="3" y="3" width="11" height="11" stroke="#111111" strokeWidth="1.8" />
            <rect x="10" y="10" width="11" height="11" stroke="#1D4ED8" strokeWidth="1.8" />
          </svg>
          <span className="font-bold text-[14px] tracking-tight text-[#111111]">VeriTwin</span>
          <span className="font-mono text-[11px] text-[#52525B] px-2 py-0.5 rounded border border-[#E4E4E0] bg-[#FFFFFF]">
            CODERED &apos;26 · PS 01
          </span>
        </div>

        <div className="font-mono text-[11px] text-[#047857] px-2.5 py-1 rounded-md border border-[#A7F3D0] bg-[#ECFDF5] inline-flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-[#047857] animate-pulse" />
          <span>DUAL-RUN ENGINE READY</span>
        </div>
      </header>

      {/* Center Hero Stack */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-6">
        <div className="max-w-xl text-center">
          <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#52525B]">
            VERIFIED AI LEGACY MODERNIZATION
          </div>
          <h1 className="mt-3 text-[56px] sm:text-[64px] font-bold tracking-tight leading-none text-[#111111]">
            VeriTwin.
          </h1>
          <p className="mt-4 text-[16px] text-[#52525B]">
            Translate legacy code. Prove 100% behavioral parity before cutover.
          </p>
          <div className="mt-8">
            <button
              type="button"
              onClick={onEnterWorkbench}
              className="h-11 px-6 rounded-md bg-[#111111] hover:bg-[#27272A] text-[#FFFFFF] text-[13.5px] font-medium inline-flex items-center gap-2.5 transition-colors duration-150"
            >
              <span>Launch Workbench</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </main>

      {/* Bottom Animated Character Rail */}
      <footer className="relative z-10 h-16 border-t border-[#E4E4E0] bg-white/85 px-6 flex items-center justify-between overflow-hidden">
        {/* 1. Left-to-Center: Legacy Loader */}
        <div className="w-[34%] relative h-full flex items-center overflow-hidden">
          <div className="animate-legacy-walk flex items-center gap-1.5">
            <svg width="26" height="28" viewBox="0 0 26 28" fill="none" className="animate-char-bob" aria-hidden="true">
              <circle cx="11" cy="6" r="3.5" stroke="#111111" strokeWidth="1.5" />
              <line x1="11" y1="9.5" x2="11" y2="19" stroke="#111111" strokeWidth="1.5" />
              <line x1="11" y1="12.5" x2="19" y2="14" stroke="#111111" strokeWidth="1.5" />
              <line x1="11" y1="19" x2="7.5" y2="26" stroke="#111111" strokeWidth="1.5" />
              <line x1="11" y1="19" x2="14.5" y2="26" stroke="#111111" strokeWidth="1.5" />
            </svg>
            <span className="font-mono text-[10px] px-1.5 py-0.5 rounded border border-[#E4E4E0] bg-[#F2F2EF] text-[#111111]">
              &#123;C&#125; v1
            </span>
          </div>
        </div>

        {/* 2. Center: Parity Inspector */}
        <div className="flex items-center gap-2 shrink-0 px-4 border-x border-[#E4E4E0] h-full bg-[#F9F9F8]">
          <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true">
            <g className="animate-inspector-nod">
              <circle cx="12" cy="6" r="3.5" stroke="#111111" strokeWidth="1.5" />
              <circle cx="21" cy="11" r="2.8" stroke="#1D4ED8" strokeWidth="1.5" />
              <line x1="12" y1="13" x2="18.5" y2="11.5" stroke="#111111" strokeWidth="1.5" />
            </g>
            <line x1="12" y1="9.5" x2="12" y2="20" stroke="#111111" strokeWidth="1.5" />
            <line x1="12" y1="20" x2="9" y2="26.5" stroke="#111111" strokeWidth="1.5" />
            <line x1="12" y1="20" x2="15" y2="26.5" stroke="#111111" strokeWidth="1.5" />
          </svg>
          <div className="relative w-16 h-6 flex items-center justify-center">
            <span className="animate-flip-red absolute font-mono text-[10px] px-1.5 py-0.5 rounded border border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]">
              DRIFT
            </span>
            <span className="animate-flip-green absolute font-mono text-[10px] px-1.5 py-0.5 rounded border border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]">
              ✓ OK
            </span>
          </div>
        </div>

        {/* 3. Center-to-Right: Modern Runner */}
        <div className="w-[34%] relative h-full flex items-center overflow-hidden">
          <div className="animate-modern-walk flex items-center gap-1.5">
            <svg width="26" height="28" viewBox="0 0 26 28" fill="none" className="animate-char-bob" aria-hidden="true">
              <circle cx="11" cy="6" r="3.5" stroke="#111111" strokeWidth="1.5" />
              <line x1="11" y1="9.5" x2="11" y2="19" stroke="#111111" strokeWidth="1.5" />
              <line x1="11" y1="12" x2="18" y2="10" stroke="#111111" strokeWidth="1.5" />
              <line x1="11" y1="19" x2="6.5" y2="26" stroke="#111111" strokeWidth="1.5" />
              <line x1="11" y1="19" x2="15.5" y2="26" stroke="#111111" strokeWidth="1.5" />
            </svg>
            <span className="font-mono text-[10px] px-1.5 py-0.5 rounded border border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]">
              v2 · 100%
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
};

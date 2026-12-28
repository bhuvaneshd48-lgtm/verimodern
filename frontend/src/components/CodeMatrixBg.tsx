import React, { useEffect, useRef } from 'react';
import type { ThemeMode } from './TopCommandBar';

interface CodeMatrixBgProps {
  theme: ThemeMode;
}

interface TokenCell {
  x: number;
  y: number;
  token: string;
  phase: number;
  speed: number;
  pulseStart: number;
  pulseDuration: number;
}

const TOKENS = [
  '0x7F',
  '01',
  'int',
  '0xA4',
  'def',
  '->',
  '220',
  'OK',
  '00',
  'ret',
  'gcc',
  '!=',
  '==',
  '0x1B',
  'py3',
  'sha',
];

export const CodeMatrixBg: React.FC<CodeMatrixBgProps> = ({ theme }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const themeRef = useRef<ThemeMode>(theme);
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({
    x: -999,
    y: -999,
    active: false,
  });

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let cells: TokenCell[] = [];
    let w = 1280;
    let h = 720;

    const rebuildGrid = () => {
      const rect = container.getBoundingClientRect();
      w = Math.max(320, Math.floor(rect.width));
      h = Math.max(320, Math.floor(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const colGap = 78;
      const rowGap = 46;
      const cols = Math.ceil(w / colGap) + 1;
      const rows = Math.ceil(h / rowGap) + 1;

      cells = [];
      let seed = 42;
      const nextRand = () => {
        seed = (1664525 * seed + 1013904223) >>> 0;
        return seed / 0xffffffff;
      };

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const offsetX = r % 2 === 1 ? colGap * 0.45 : 0;
          cells.push({
            x: c * colGap + offsetX - 10,
            y: r * rowGap + 24,
            token: TOKENS[Math.floor(nextRand() * TOKENS.length)],
            phase: nextRand() * Math.PI * 2,
            speed: 0.45 + nextRand() * 0.7,
            pulseStart: -99999,
            pulseDuration: 1800 + nextRand() * 1400,
          });
        }
      }
    };

    rebuildGrid();
    const ro = new ResizeObserver(rebuildGrid);
    ro.observe(container);

    const onMouseMove = (e: MouseEvent) => {
      const rect = container.getBoundingClientRect();
      pointerRef.current = {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
        active: true,
      };
    };

    const onMouseLeave = () => {
      pointerRef.current.active = false;
    };

    container.addEventListener('mousemove', onMouseMove);
    container.addEventListener('mouseleave', onMouseLeave);

    let rafId = 0;
    let lastPulseSpawn = 0;

    const render = (now: number) => {
      const isDark = themeRef.current === 'dark';
      ctx.clearRect(0, 0, w, h);

      // Subtle soft radial cursor-follow highlight
      const ptr = pointerRef.current;
      if (ptr.active) {
        const grad = ctx.createRadialGradient(
          ptr.x,
          ptr.y,
          0,
          ptr.x,
          ptr.y,
          210
        );
        if (isDark) {
          grad.addColorStop(0, 'rgba(16, 185, 129, 0.06)');
          grad.addColorStop(1, 'rgba(16, 185, 129, 0)');
        } else {
          grad.addColorStop(0, 'rgba(5, 150, 105, 0.055)');
          grad.addColorStop(1, 'rgba(5, 150, 105, 0)');
        }
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      }

      // Periodically flip a few random tokens emerald like verification pulses
      if (!prefersReducedMotion && now - lastPulseSpawn > 280 && cells.length > 0) {
        lastPulseSpawn = now;
        const count = 2;
        for (let i = 0; i < count; i++) {
          const idx = Math.floor(Math.random() * cells.length);
          const cell = cells[idx];
          if (now - cell.pulseStart > cell.pulseDuration) {
            cell.pulseStart = now;
            if (Math.random() > 0.5) {
              cell.token = TOKENS[Math.floor(Math.random() * TOKENS.length)];
            }
          }
        }
      }

      ctx.font = '500 10.5px "JetBrains Mono", ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const baseRgb = isDark ? '161, 161, 170' : '82, 82, 91';
      const emeraldRgb = isDark ? '16, 185, 129' : '5, 150, 105';

      for (let i = 0; i < cells.length; i++) {
        const cell = cells[i];

        // Gentle base shimmer kept strictly restrained (0.04 – 0.105)
        const shimmer = prefersReducedMotion
          ? 0.5
          : 0.5 + 0.5 * Math.sin((now / 1000) * cell.speed + cell.phase);
        let alpha = isDark
          ? 0.045 + shimmer * 0.055
          : 0.05 + shimmer * 0.055;

        // Soft cursor proximity lift
        let nearBoost = 0;
        if (ptr.active) {
          const dx = cell.x - ptr.x;
          const dy = cell.y - ptr.y;
          const dSq = dx * dx + dy * dy;
          if (dSq < 180 * 180) {
            nearBoost = (1 - Math.sqrt(dSq) / 180) * 0.075;
          }
        }

        // Occasional emerald verification flip pulse (capped <= 0.16)
        const pAge = now - cell.pulseStart;
        if (pAge >= 0 && pAge < cell.pulseDuration) {
          const pFrac = pAge / cell.pulseDuration;
          const envelope = Math.sin(pFrac * Math.PI);
          const eAlpha = Math.min(0.16, 0.06 + envelope * 0.1);
          ctx.fillStyle = `rgba(${emeraldRgb}, ${eAlpha.toFixed(3)})`;
        } else if (nearBoost > 0.03) {
          const eAlpha = Math.min(0.16, alpha + nearBoost);
          ctx.fillStyle = `rgba(${emeraldRgb}, ${eAlpha.toFixed(3)})`;
        } else {
          ctx.fillStyle = `rgba(${baseRgb}, ${Math.min(0.13, alpha + nearBoost).toFixed(3)})`;
        }

        ctx.fillText(cell.token, cell.x, cell.y);
      }

      if (!prefersReducedMotion) {
        rafId = requestAnimationFrame(render);
      }
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      container.removeEventListener('mousemove', onMouseMove);
      container.removeEventListener('mouseleave', onMouseLeave);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="absolute inset-0 overflow-hidden bg-[var(--bg-canvas)] transition-colors duration-200"
    >
      <canvas ref={canvasRef} className="block w-full h-full" />
      {/* Very subtle center vignette so foreground hero text stays razor-crisp */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            theme === 'dark'
              ? 'radial-gradient(circle at 50% 50%, rgba(9, 9, 11, 0.68) 0%, rgba(9, 9, 11, 0.12) 55%, rgba(9, 9, 11, 0.45) 100%)'
              : 'radial-gradient(circle at 50% 50%, rgba(250, 250, 250, 0.72) 0%, rgba(250, 250, 250, 0.15) 55%, rgba(250, 250, 250, 0.42) 100%)',
        }}
      />
    </div>
  );
};

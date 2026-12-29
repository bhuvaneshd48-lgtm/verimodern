import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Play, ShieldAlert, CheckCircle2, AlertTriangle } from 'lucide-react';
import type {
  TestGraphNode,
  VerificationPhase,
  VerifiedModule,
} from '../types/verimodern';
import type { ThemeMode } from './TopCommandBar';
import { buildTestGraphNodes, GRAPH_TOTAL_NODES } from '../lib/testGraphData';

import type { VerificationAttempt } from '../lib/testGraphData';

interface VerificationGraphProps {
  module: VerifiedModule;
  functionName: string;
  phase: VerificationPhase;
  selectedAttempt: VerificationAttempt;
  theme: ThemeMode;
  onReplayWave: () => void;
  onSelectNode: (node: TestGraphNode) => void;
}

interface PositionedNode {
  node: TestGraphNode;
  x: number;
  y: number;
  clusterX: number;
  clusterY: number;
}

const EASE = [0.2, 0.8, 0.2, 1] as const;

export const VerificationGraph: React.FC<VerificationGraphProps> = ({
  module,
  functionName,
  phase,
  selectedAttempt,
  theme,
  onReplayWave,
  onSelectNode,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hoveredIdRef = useRef<number | null>(null);
  const phaseRef = useRef<VerificationPhase>(phase);
  const attemptRef = useRef<VerificationAttempt>(selectedAttempt);
  const waveStartRef = useRef<number>(performance.now());
  const themeRef = useRef<ThemeMode>(theme);
  const positionedRef = useRef<PositionedNode[]>([]);
  const sizeRef = useRef<{ w: number; h: number }>({ w: 800, h: 520 });

  const [hovered, setHovered] = useState<{
    node: TestGraphNode;
    x: number;
    y: number;
  } | null>(null);

  const isStub = module.status === 'MANUAL_STUB_REQUIRED';
  const totalNodes =
    !isStub && module.total_tests > 50
      ? module.total_tests
      : GRAPH_TOTAL_NODES;

  const { clusters, nodes } = useMemo(
    () => buildTestGraphNodes(module, totalNodes),
    [module, totalNodes]
  );

  const primaryCounterexampleNode = useMemo(
    () => nodes.find((n) => n.isPrimaryCounterexample) ?? null,
    [nodes]
  );

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  useEffect(() => {
    attemptRef.current = selectedAttempt;
    waveStartRef.current = performance.now();
  }, [selectedAttempt]);

  useEffect(() => {
    if (phase === 'running_pass1' || phase === 'verifying_patch') {
      waveStartRef.current = performance.now();
    }
    phaseRef.current = phase;
  }, [phase]);

  // Reset wave whenever module changes
  useEffect(() => {
    waveStartRef.current = performance.now();
    hoveredIdRef.current = null;
    setHovered(null);
  }, [module.module]);

  // Main 60fps Canvas Render Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const recomputeLayout = () => {
      const rect = container.getBoundingClientRect();
      const w = Math.max(320, Math.floor(rect.width));
      const h = Math.max(320, Math.floor(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      sizeRef.current = { w, h };

      const cx = w / 2;
      const cy = h / 2 + 6;
      const orbitX = Math.min(w * 0.31, 255);
      const orbitY = Math.min(h * 0.3, 165);
      const clusterScale = Math.min(w, h) < 560 ? 0.76 : 1;

      positionedRef.current = nodes.map((node) => {
        const meta = clusters[node.clusterIndex];
        const clusterX = cx + Math.cos(meta.angleRad) * orbitX;
        const clusterY = cy + Math.sin(meta.angleRad) * orbitY;
        return {
          node,
          clusterX,
          clusterY,
          x: clusterX + Math.cos(node.localAngle) * node.localRadius * clusterScale,
          y: clusterY + Math.sin(node.localAngle) * node.localRadius * clusterScale,
        };
      });
    };

    recomputeLayout();
    const ro = new ResizeObserver(recomputeLayout);
    ro.observe(container);

    let rafId = 0;

    const render = (now: number) => {
      const { w, h } = sizeRef.current;
      const cx = w / 2;
      const cy = h / 2 + 6;
      const isDark = themeRef.current === 'dark';
      const curPhase = phaseRef.current;
      const elapsedSec = (now - waveStartRef.current) / 1000;
      const sweep = Math.min(1, elapsedSec / 2.2);
      const hoveredId = hoveredIdRef.current;

      const palette = isDark
        ? {
            edgeBase: 'rgba(161, 161, 170, 0.08)',
            edgeDim: 'rgba(161, 161, 170, 0.03)',
            edgeHub: 'rgba(161, 161, 170, 0.16)',
            edgeEmerald: 'rgba(16, 185, 129, 0.32)',
            edgeCrimson: 'rgba(239, 68, 68, 0.55)',
            edgeAmber: 'rgba(245, 158, 11, 0.5)',
            queued: '#52525B',
            emerald: '#10B981',
            crimson: '#EF4444',
            amber: '#F59E0B',
            hubFill: '#111114',
            hubBorder: '#3F3F46',
            hubText: '#F4F4F5',
            label: '#A1A1AA',
            labelSub: '#71717A',
          }
        : {
            edgeBase: 'rgba(82, 82, 91, 0.11)',
            edgeDim: 'rgba(82, 82, 91, 0.04)',
            edgeHub: 'rgba(82, 82, 91, 0.22)',
            edgeEmerald: 'rgba(5, 150, 105, 0.36)',
            edgeCrimson: 'rgba(220, 38, 38, 0.55)',
            edgeAmber: 'rgba(180, 83, 9, 0.52)',
            queued: '#A1A1AA',
            emerald: '#059669',
            crimson: '#DC2626',
            amber: '#B45309',
            hubFill: '#FFFFFF',
            hubBorder: '#D4D4D8',
            hubText: '#09090B',
            label: '#3F3F46',
            labelSub: '#71717A',
          };

      ctx.clearRect(0, 0, w, h);

      const positioned = positionedRef.current;

      // 1. Subtle radial cluster guide rings
      const orbitX = Math.min(w * 0.31, 255);
      const orbitY = Math.min(h * 0.3, 165);
      clusters.forEach((meta) => {
        const ax = cx + Math.cos(meta.angleRad) * orbitX;
        const ay = cy + Math.sin(meta.angleRad) * orbitY;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(ax, ay);
        ctx.strokeStyle = palette.edgeHub;
        ctx.lineWidth = 1;
        ctx.stroke();
      });

      // 2. Hairline node -> cluster anchor edges
      ctx.lineWidth = 0.7;
      for (let i = 0; i < positioned.length; i++) {
        const p = positioned[i];
        const isHov = hoveredId === p.node.id;
        if (hoveredId !== null && !isHov) {
          ctx.strokeStyle = palette.edgeDim;
        } else if (isHov) {
          ctx.strokeStyle = p.node.failsInPass1 &&
            (curPhase === 'counterexample_caught' || curPhase === 'running_pass1')
            ? palette.edgeCrimson
            : palette.edgeEmerald;
        } else {
          ctx.strokeStyle = palette.edgeBase;
        }
        ctx.beginPath();
        ctx.moveTo(p.clusterX, p.clusterY);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }

      // Highlight full path to center hub on hovered node
      if (hoveredId !== null) {
        const target = positioned.find((p) => p.node.id === hoveredId);
        if (target) {
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(target.clusterX, target.clusterY);
          ctx.lineTo(target.x, target.y);
          ctx.strokeStyle =
            isStub
              ? palette.edgeAmber
              : target.node.failsInPass1 && curPhase === 'counterexample_caught'
                ? palette.edgeCrimson
                : palette.edgeEmerald;
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }
      }

      // 3. Draw all 220 nodes synced EXACTLY to the active Attempt
      const pulse = 0.5 + 0.5 * Math.sin(now / 180);
      const curAttempt = attemptRef.current;
      const attemptNum = curAttempt.attemptNumber;

      for (let i = 0; i < positioned.length; i++) {
        const p = positioned[i];
        const n = p.node;
        const isHov = hoveredId === n.id;
        const failsThisAttempt = n.failsUpToAttempt >= attemptNum;

        let color = palette.queued;
        let radius = 2.0;

        if (n.isStubNode) {
          color = palette.amber;
          radius = 3.6 + pulse * 0.9;
        } else if (curPhase === 'running_pass1') {
          if (n.orderNorm <= sweep) {
            if (failsThisAttempt) {
              color = palette.crimson;
              radius = 2.6 + pulse * 0.8;
            } else {
              color = palette.emerald;
              radius = 2.1;
            }
          }
        } else if (curPhase === 'patching') {
          if (failsThisAttempt) {
            color = palette.amber;
            radius = 2.7 + pulse * 0.9;
          } else {
            color = palette.emerald;
            radius = 2.1;
          }
        } else if (failsThisAttempt) {
          color = palette.crimson;
          radius = 2.6 + pulse * 0.8;
        } else {
          color = palette.emerald;
          radius = 2.1;
        }

        if (isHov) {
          radius += 2.2;
        }

        ctx.beginPath();
        ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();

        if (
          isHov ||
          (n.isPrimaryCounterexample && failsThisAttempt) ||
          n.isStubNode
        ) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, radius + 3.2, 0, Math.PI * 2);
          ctx.strokeStyle = color;
          ctx.lineWidth = 1;
          ctx.globalAlpha = 0.45;
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
      }

      // 4. Cluster labels (razor-sharp mono)
      ctx.textAlign = 'center';
      clusters.forEach((meta) => {
        const ax = cx + Math.cos(meta.angleRad) * orbitX;
        const ay = cy + Math.sin(meta.angleRad) * orbitY;
        const labelY = meta.angleRad < 0 ? ay - 80 : ay + 84;
        const clampedY = Math.max(26, Math.min(h - 24, labelY));

        ctx.font = '600 10.5px "Inter", system-ui, sans-serif';
        ctx.fillStyle = palette.label;
        ctx.fillText(meta.name, ax, clampedY);

        ctx.font = '400 9.5px "JetBrains Mono", monospace';
        ctx.fillStyle = palette.labelSub;
        ctx.fillText(meta.subtitle, ax, clampedY + 13);
      });

      // 5. Center Hub Node (active C function)
      const hubText = `${functionName}()`;
      ctx.font = '500 11.5px "JetBrains Mono", monospace';
      const hubW = Math.max(138, ctx.measureText(hubText).width + 32);
      const hubH = 38;
      const hx = cx - hubW / 2;
      const hy = cy - hubH / 2;

      ctx.beginPath();
      ctx.roundRect(hx, hy, hubW, hubH, 6);
      ctx.fillStyle = palette.hubFill;
      ctx.fill();
      ctx.lineWidth = 1.25;
      ctx.strokeStyle =
        isStub
          ? palette.amber
          : curPhase === 'counterexample_caught'
            ? palette.crimson
            : curPhase === 'patching'
              ? palette.amber
              : curPhase === 'verified'
                ? palette.emerald
                : palette.hubBorder;
      ctx.stroke();

      ctx.fillStyle = palette.hubText;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(hubText, cx, cy);
      ctx.textBaseline = 'alphabetic';

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [clusters, nodes, functionName, isStub]);

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;

    let closest: PositionedNode | null = null;
    let minDistSq = 12 * 12;
    for (const p of positionedRef.current) {
      const dx = p.x - mx;
      const dy = p.y - my;
      const dSq = dx * dx + dy * dy;
      if (dSq < minDistSq) {
        minDistSq = dSq;
        closest = p;
      }
    }

    if (closest) {
      hoveredIdRef.current = closest.node.id;
      setHovered({
        node: closest.node,
        x: closest.x,
        y: closest.y,
      });
    } else if (hoveredIdRef.current !== null) {
      hoveredIdRef.current = null;
      setHovered(null);
    }
  };

  const handleMouseLeave = () => {
    hoveredIdRef.current = null;
    setHovered(null);
  };

  const handleClick = () => {
    if (hoveredIdRef.current === null) return;
    const target = positionedRef.current.find(
      (p) => p.node.id === hoveredIdRef.current
    );
    if (target) {
      onSelectNode(target.node);
    }
  };

  const scoreLabel = isStub
    ? `1000/1000 LOGIC · 2 fopen() PAUSED`
    : selectedAttempt.failed > 0
      ? `${selectedAttempt.label.toUpperCase()}: ${selectedAttempt.passed}/${selectedAttempt.total} (${selectedAttempt.failed} FAILED)`
      : `${selectedAttempt.label.toUpperCase()}: ${selectedAttempt.passed}/${selectedAttempt.total} VERIFIED`;

  return (
    <div
      ref={containerRef}
      className="relative flex-1 min-h-0 w-full home-dot-grid overflow-hidden select-none"
    >
      <canvas
        ref={canvasRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        onClick={handleClick}
        className={`block w-full h-full ${
          hovered ? 'cursor-pointer' : 'cursor-default'
        }`}
      />

      {/* Top-Left Compact Legend & Score */}
      <div className="pointer-events-none absolute top-3.5 left-4 flex items-center gap-3">
        <div className="pointer-events-auto inline-flex items-center gap-2 px-2.5 py-1 rounded-[4px] bg-[var(--bg-surface)] border border-[var(--border)] font-mono tabular-nums text-[10.5px]">
          {isStub ? (
            <AlertTriangle className="w-3 h-3 text-[var(--amber)]" />
          ) : phase === 'counterexample_caught' ? (
            <ShieldAlert className="w-3 h-3 text-[var(--crimson)]" />
          ) : (
            <CheckCircle2 className="w-3 h-3 text-[var(--accent)]" />
          )}
          <span className="text-[var(--text-primary)] font-medium">
            {scoreLabel}
          </span>
        </div>

        <div className="hidden md:flex items-center gap-3 px-2.5 py-1 rounded-[4px] bg-[var(--bg-surface)] border border-[var(--border)] text-[10px] font-mono text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[var(--accent)]" />
            Pass
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[var(--crimson)]" />
            Fail@1
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[var(--amber)]" />
            Repair
          </span>
        </div>
      </div>

      {/* Top-Right Replay Wave Button */}
      <div className="absolute top-3.5 right-4 flex items-center gap-2">
        <span className="hidden lg:inline font-mono text-[10px] text-[var(--text-muted)]">
          Click any node to jump to code
        </span>
        <button
          type="button"
          onClick={onReplayWave}
          className="h-[28px] px-2.5 rounded-[4px] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] border border-[var(--border)] text-[11px] font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 transition-colors duration-150"
        >
          <Play className="w-3 h-3 text-[var(--accent)] fill-current" />
          <span>Replay Wave</span>
        </button>
      </div>

      {/* Inline Counterexample Callout when viewing a failing Attempt */}
      <AnimatePresence>
        {selectedAttempt.failed > 0 && primaryCounterexampleNode && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ duration: 0.2, ease: EASE }}
            className={`absolute bottom-4 left-1/2 -translate-x-1/2 px-3.5 py-2.5 rounded-[6px] border bg-[var(--bg-surface)] flex items-center gap-3 font-mono text-[11px] ${
              phase === 'patching'
                ? 'border-[var(--amber-border)]'
                : 'border-[var(--crimson-border)]'
            }`}
          >
            <ShieldAlert
              className="w-4 h-4 shrink-0"
              style={{
                color: phase === 'patching' ? 'var(--amber)' : 'var(--crimson)',
              }}
            />
            <span className="text-[var(--text-primary)] whitespace-nowrap">
              {selectedAttempt.failed} failing in {selectedAttempt.label} ·{' '}
              {primaryCounterexampleNode.inputSummary} → C:{' '}
              <strong className="text-[var(--accent)]">
                {primaryCounterexampleNode.cOutput}
              </strong>{' '}
              vs Py:{' '}
              <strong
                style={{
                  color:
                    phase === 'patching' ? 'var(--amber)' : 'var(--crimson)',
                }}
              >
                {primaryCounterexampleNode.pyPass1Output}
              </strong>
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Interactive Node Hover Tooltip */}
      <AnimatePresence>
        {hovered && (
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.12 }}
            style={{
              left: Math.min(
                Math.max(12, hovered.x + 14),
                sizeRef.current.w - 252
              ),
              top: Math.max(12, hovered.y - 108),
            }}
            className="pointer-events-none absolute z-20 w-[238px] rounded-[5px] bg-[var(--bg-surface)] border border-[var(--border-strong)] p-2.5 space-y-1.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10.5px] font-semibold text-[var(--text-primary)] truncate">
                {hovered.node.clusterName}
              </span>
              <span
                className={`font-mono text-[9px] px-1.5 py-0.5 rounded-[2px] border leading-none ${
                  hovered.node.isStubNode
                    ? 'text-[var(--amber)] bg-[var(--amber-soft)] border-[var(--amber-border)]'
                    : hovered.node.failsUpToAttempt >= selectedAttempt.attemptNumber
                      ? 'text-[var(--crimson)] bg-[var(--crimson-soft)] border-[var(--crimson-border)]'
                      : 'text-[var(--accent)] bg-[var(--accent-soft)] border-[var(--accent-border)]'
                }`}
              >
                {hovered.node.isStubNode
                  ? 'MANUAL STUB'
                  : hovered.node.failsUpToAttempt >= selectedAttempt.attemptNumber
                    ? `FAIL@${selectedAttempt.attemptNumber}`
                    : 'PASS'}
              </span>
            </div>
            <div className="font-mono text-[10px] text-[var(--text-secondary)] truncate">
              {hovered.node.inputSummary}
            </div>
            <div className="pt-1 border-t border-[var(--border)] flex items-center justify-between font-mono tabular-nums text-[10px]">
              <span className="text-[var(--text-muted)]">
                C: <strong className="text-[var(--text-primary)]">{hovered.node.cOutput}</strong>
              </span>
              <span className="text-[var(--text-muted)]">
                Py:{' '}
                <strong className="text-[var(--text-primary)]">
                  {phase === 'counterexample_caught' ||
                  phase === 'running_pass1'
                    ? hovered.node.pyPass1Output
                    : hovered.node.pyRepairedOutput}
                </strong>
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

import React, { useEffect, useMemo, useState } from 'react';
import ReactFlow, {
  Background,
  BackgroundVariant,
  Controls,
  Handle,
  Position,
  getBezierPath,
  type EdgeProps,
  type NodeProps,
} from 'reactflow';
import 'reactflow/dist/style.css';
import { X, Wrench, CheckCircle2, AlertTriangle } from 'lucide-react';
import type { GraphNodeData, GraphNodeStatus, GraphPayload } from '../types';

type GraphMode = 'control_flow' | 'parity_drift' | 'execution_trace';

interface DiffGraphViewProps {
  graph: GraphPayload | null;
  selectedRuleId: string | null;
  onSelectRuleId: (ruleId: string | null) => void;
  onRepairRule: (nodeData: GraphNodeData) => Promise<void>;
  isRepairing: boolean;
  repairSteps: string[];
}

const STATUS_BAR_COLOR: Record<GraphNodeStatus, string> = {
  emerald: 'var(--emerald)',
  crimson: 'var(--crimson)',
  amber: 'var(--amber)',
  violet_dashed: '#64748B',
};

const VeriModernNode: React.FC<
  NodeProps<GraphNodeData & { dimmed?: boolean; mode: GraphMode }>
> = ({ data, selected }) => {
  const accentColor = STATUS_BAR_COLOR[data.parity_status];
  const isDashed = data.parity_status === 'violet_dashed';
  const isCrimson = data.parity_status === 'crimson';

  return (
    <div
      className={`relative w-[286px] rounded-md bg-[var(--bg-surface)] text-left transition-all duration-300 ${
        isDashed
          ? 'border border-dashed border-[var(--border-strong)]'
          : isCrimson
            ? 'border-[1.5px] border-[var(--crimson)]'
            : 'border-[1.5px] border-[var(--border-strong)]'
      } ${selected ? 'ring-2 ring-[var(--cobalt)]' : ''} ${
        data.dimmed ? 'opacity-65' : 'opacity-100'
      }`}
    >
      <div
        className="absolute left-0 top-0 bottom-0 w-[4px] rounded-l-[5px] transition-colors duration-300"
        style={{ backgroundColor: accentColor }}
      />
      <Handle
        type="target"
        position={Position.Left}
        className="!w-2 !h-2 !border-[var(--bg-surface)]"
        style={{ backgroundColor: accentColor }}
      />
      <div className="px-3.5 py-2.5 pl-4 space-y-1">
        <div className="flex items-center justify-between gap-2">
          <span
            className="font-mono text-[10px] font-semibold uppercase tracking-wider"
            style={{
              color: isCrimson ? 'var(--crimson)' : 'var(--text-secondary)',
            }}
          >
            {data.rule_id}
          </span>
          <span className="font-mono tabular-nums text-[10px] text-[var(--text-muted)]">
            L{data.line_range[0]}–{data.line_range[1]}
          </span>
        </div>
        <div className="text-[13px] font-semibold text-[var(--text-primary)] truncate">
          {data.label}
        </div>
        <div className="font-mono text-[10.5px] text-[var(--text-secondary)] truncate">
          {data.file_path} · {data.function_name}()
        </div>
      </div>
      <Handle
        type="source"
        position={Position.Right}
        className="!w-2 !h-2 !border-[var(--bg-surface)]"
        style={{ backgroundColor: accentColor }}
      />
    </div>
  );
};

const PacketEdge: React.FC<
  EdgeProps<{ parity_status?: GraphNodeStatus; active?: boolean }>
> = ({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  data,
}) => {
  const [edgePath] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  });

  const status = data?.parity_status ?? 'emerald';
  const isCrimson = status === 'crimson';
  const isAmber = status === 'amber';
  const isDashed = status === 'violet_dashed';

  const strokeColor = isCrimson
    ? 'var(--crimson)'
    : isAmber
      ? 'var(--amber)'
      : data?.active
        ? 'var(--cobalt)'
        : isDashed
          ? '#64748B'
          : 'var(--emerald)';

  const packetColor = isCrimson
    ? '#DC2626'
    : isAmber
      ? '#D97706'
      : '#059669';

  return (
    <g>
      <path
        id={id}
        d={edgePath}
        fill="none"
        stroke={strokeColor}
        strokeWidth={isCrimson || data?.active ? 2.2 : 1.5}
        strokeOpacity={isDashed ? 0.5 : isCrimson || data?.active ? 0.95 : 0.65}
        strokeDasharray={isDashed ? '5 4' : undefined}
        style={{ transition: 'stroke 420ms ease, stroke-opacity 420ms ease' }}
      />
      {!isDashed && (
        <circle
          r={isCrimson ? 4.4 : 3.2}
          fill={packetColor}
          style={{ transition: 'fill 420ms ease' }}
        >
          <animateMotion
            dur={isCrimson ? '1.35s' : '2.4s'}
            repeatCount="indefinite"
            path={edgePath}
          />
          {isCrimson && (
            <animate
              attributeName="r"
              values="3.8;5.4;3.8"
              dur="0.9s"
              repeatCount="indefinite"
            />
          )}
        </circle>
      )}
    </g>
  );
};

const nodeTypes = { veritwinNode: VeriModernNode };
const edgeTypes = { packetEdge: PacketEdge };

export const DiffGraphView: React.FC<DiffGraphViewProps> = ({
  graph,
  selectedRuleId,
  onSelectRuleId,
  onRepairRule,
  isRepairing,
  repairSteps,
}) => {
  const [mode, setMode] = useState<GraphMode>('parity_drift');
  const [inspectedNode, setInspectedNode] = useState<GraphNodeData | null>(null);

  // Sync inspector to the matching MODERN node first so headers & snippets always show real modern paths
  useEffect(() => {
    if (!graph || !selectedRuleId) return;
    const modernMatch = graph.nodes.find(
      (n) => n.data.rule_id === selectedRuleId && n.data.side === 'modern'
    );
    const anyMatch = graph.nodes.find((n) => n.data.rule_id === selectedRuleId);
    const resolved = modernMatch ?? anyMatch;
    if (resolved) {
      setInspectedNode(resolved.data);
    }
  }, [graph, selectedRuleId]);

  const modernFilePathForInspected = useMemo(() => {
    if (!inspectedNode) return '';
    if (inspectedNode.side === 'modern' || inspectedNode.side === 'plugin') {
      return inspectedNode.file_path;
    }
    const pairedModern = graph?.nodes.find(
      (n) =>
        n.data.rule_id === inspectedNode.rule_id && n.data.side === 'modern'
    );
    return pairedModern?.data.file_path ?? 'Pruned (dead branch)';
  }, [graph, inspectedNode]);

  const flowNodes = useMemo(() => {
    if (!graph) return [];
    const activeRule = inspectedNode?.rule_id ?? selectedRuleId;
    return graph.nodes.map((n) => {
      const traceDim =
        mode === 'execution_trace' &&
        graph.active_trace_ids.length > 0 &&
        !graph.active_trace_ids.includes(n.data.rule_id);
      const selDim = activeRule ? n.data.rule_id !== activeRule : false;
      return {
        ...n,
        data: {
          ...n.data,
          mode,
          dimmed: traceDim || selDim,
        },
      };
    });
  }, [graph, inspectedNode, selectedRuleId, mode]);

  const flowEdges = useMemo(() => {
    if (!graph) return [];
    const activeRule = inspectedNode?.rule_id ?? selectedRuleId;
    return graph.edges.map((e) => ({
      ...e,
      type: 'packetEdge',
      data: {
        parity_status: e.parity_status,
        active: activeRule ? e.rule_id === activeRule : false,
      },
    }));
  }, [graph, inspectedNode, selectedRuleId]);

  if (!graph) {
    return (
      <div className="flex-1 flex items-center justify-center text-[13px] text-[var(--text-secondary)]">
        Loading AST Traceability Graph…
      </div>
    );
  }

  return (
    <div className="flex-1 min-h-0 flex relative overflow-hidden">
      <div className="flex-1 h-full relative">
        {/* Floating Top-Left Mode Switcher */}
        <div className="absolute top-4 left-4 z-10 inline-flex rounded-md border border-[var(--border)] bg-[var(--bg-surface)] p-0.5">
          {(
            [
              { id: 'control_flow', label: 'Control-Flow' },
              { id: 'parity_drift', label: 'Parity & Drift' },
              { id: 'execution_trace', label: 'Execution Trace' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setMode(item.id)}
              className={`px-3 py-1.5 rounded text-[11.5px] font-medium transition-colors duration-150 ${
                mode === item.id
                  ? 'bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <ReactFlow
          nodes={flowNodes}
          edges={flowEdges}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          fitView
          onNodeClick={(_, node) => {
            const clicked = node.data as GraphNodeData;
            // When clicking a legacy node that has a modern counterpart, keep inspector consistent
            setInspectedNode(clicked);
            onSelectRuleId(clicked.rule_id);
          }}
          onPaneClick={() => {
            setInspectedNode(null);
            onSelectRuleId(null);
          }}
        >
          <Background
            variant={BackgroundVariant.Dots}
            gap={20}
            size={1}
            color="#94A3B8"
            style={{ opacity: 0.35 }}
          />
          <Controls />
        </ReactFlow>
      </div>

      {/* Right Slide-Over Inspector Drawer */}
      {inspectedNode && (
        <aside className="w-[460px] shrink-0 h-full bg-[var(--bg-surface)] border-l border-[var(--border)] flex flex-col overflow-hidden transition-colors duration-150">
          <div className="px-5 py-3.5 border-b border-[var(--border)] flex items-center justify-between bg-[var(--bg-elevated)]">
            <div className="min-w-0">
              <div
                className="font-mono text-[10.5px] font-semibold uppercase"
                style={{
                  color:
                    inspectedNode.parity_status === 'crimson'
                      ? 'var(--crimson)'
                      : inspectedNode.parity_status === 'emerald'
                        ? 'var(--emerald)'
                        : 'var(--text-secondary)',
                }}
              >
                {inspectedNode.rule_id} •{' '}
                {inspectedNode.parity_status.toUpperCase()}
              </div>
              <h3 className="text-[14px] font-semibold text-[var(--text-primary)] truncate">
                {inspectedNode.label}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => {
                setInspectedNode(null);
                onSelectRuleId(null);
              }}
              className="p-1.5 rounded hover:bg-[var(--border)] text-[var(--text-secondary)]"
              aria-label="Close inspector drawer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            <p className="text-[12.5px] text-[var(--text-secondary)] leading-relaxed">
              {inspectedNode.summary}
            </p>

            {/* Failing Diff & Live Gemini Repair CTA */}
            {inspectedNode.parity_status === 'crimson' &&
              inspectedNode.failing_diff && (
                <div className="rounded-md border border-[var(--crimson-border)] bg-[var(--crimson-soft)] p-4 space-y-3">
                  <div className="flex items-center gap-2 text-[var(--crimson)] font-semibold text-[12.5px]">
                    <AlertTriangle className="w-4 h-4" />
                    <span>Parity Mismatch Detected</span>
                  </div>
                  <div className="font-mono tabular-nums text-[11.5px] text-[var(--text-primary)] space-y-1">
                    <div>Field: {inspectedNode.failing_diff.field}</div>
                    <div>
                      Legacy Output: ₹
                      {String(inspectedNode.failing_diff.legacy_val)}
                    </div>
                    <div>
                      Modern Output: ₹
                      {String(inspectedNode.failing_diff.modern_val)}
                    </div>
                  </div>

                  {repairSteps.length > 0 && (
                    <div className="rounded border border-[var(--border)] bg-[var(--bg-surface)] p-2.5 font-mono text-[11px] text-[var(--emerald)] space-y-1">
                      {repairSteps.map((st, idx) => (
                        <div key={idx} className="flex items-center gap-1.5">
                          <CheckCircle2 className="w-3 h-3 shrink-0" />
                          <span>{st}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={isRepairing}
                    onClick={() => onRepairRule(inspectedNode)}
                    className="w-full h-9 rounded-md bg-[var(--btn-primary-bg)] hover:bg-[var(--btn-primary-hover)] text-[var(--btn-primary-text)] text-[12px] font-medium inline-flex items-center justify-center gap-2 disabled:opacity-60 transition-colors"
                  >
                    <Wrench className="w-3.5 h-3.5" />
                    <span>
                      {isRepairing
                        ? 'Patching & Re-Verifying 55 Tests…'
                        : 'Generate Verified Fix with Gemini'}
                    </span>
                  </button>
                </div>
              )}

            {/* Verified Banner after Repair */}
            {inspectedNode.parity_status === 'emerald' &&
              repairSteps.length > 0 && (
                <div className="rounded-md border border-[var(--emerald-border)] bg-[var(--emerald-soft)] p-3.5 space-y-1.5">
                  <div className="flex items-center gap-2 text-[var(--emerald)] font-semibold text-[12px]">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Verified 100% Parity Restored</span>
                  </div>
                  {repairSteps.map((st, idx) => (
                    <div
                      key={idx}
                      className="font-mono text-[10.5px] text-[var(--text-secondary)]"
                    >
                      {st}
                    </div>
                  ))}
                </div>
              )}

            {/* Legacy Code Snippet */}
            <div className="space-y-1.5">
              <div className="font-mono text-[10.5px] uppercase text-[var(--text-muted)]">
                Legacy Source (legacy_engine/calculate_checkout.py)
              </div>
              <pre className="p-3 rounded-md border border-[var(--border)] bg-[var(--bg-elevated)] font-mono text-[11px] text-[var(--text-primary)] overflow-x-auto leading-relaxed">
                {inspectedNode.legacy_code_snippet}
              </pre>
            </div>

            {/* Modern Code Snippet (always real modern file path!) */}
            <div className="space-y-1.5">
              <div className="font-mono text-[10.5px] uppercase text-[var(--text-muted)]">
                Modern Service ({modernFilePathForInspected})
              </div>
              <pre className="p-3 rounded-md border border-[var(--border)] bg-[var(--bg-elevated)] font-mono text-[11px] text-[var(--text-primary)] overflow-x-auto leading-relaxed">
                {inspectedNode.modern_code_snippet}
              </pre>
            </div>
          </div>
        </aside>
      )}
    </div>
  );
};

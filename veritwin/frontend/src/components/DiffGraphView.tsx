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
  emerald: '#059669',
  crimson: '#DC2626',
  amber: '#D97706',
  violet_dashed: '#64748B',
};

const VeriTwinNode: React.FC<NodeProps<GraphNodeData & { dimmed?: boolean; mode: GraphMode }>> = ({
  data,
  selected,
}) => {
  const accentColor = STATUS_BAR_COLOR[data.parity_status];
  const isDashed = data.parity_status === 'violet_dashed';

  return (
    <div
      className={`relative w-[280px] rounded-md bg-[#FFFFFF] border text-left transition-opacity duration-150 ${
        isDashed ? 'border-dashed border-[#94A3B8]' : 'border-[#E4E4E0]'
      } ${selected ? 'ring-2 ring-[#1D4ED8]' : ''} ${data.dimmed ? 'opacity-40' : 'opacity-100'}`}
    >
      <div
        className="absolute left-0 top-0 bottom-0 w-[3px] rounded-l-md"
        style={{ backgroundColor: accentColor }}
      />
      <Handle type="target" position={Position.Left} className="!w-2 !h-2 !bg-[#1D4ED8]" />
      <div className="px-3.5 py-2.5 pl-4 space-y-1">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[10px] uppercase tracking-wider text-[#52525B]">
            {data.rule_id}
          </span>
          <span className="font-mono text-[10px] text-[#9CA3AF]">
            L{data.line_range[0]}–{data.line_range[1]}
          </span>
        </div>
        <div className="text-[12.5px] font-semibold text-[#111111] truncate">{data.label}</div>
        <div className="font-mono text-[10.5px] text-[#52525B] truncate">
          {data.file_path} · {data.function_name}()
        </div>
      </div>
      <Handle type="source" position={Position.Right} className="!w-2 !h-2 !bg-[#1D4ED8]" />
    </div>
  );
};

const PacketEdge: React.FC<EdgeProps<{ parity_status?: GraphNodeStatus; active?: boolean }>> = ({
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
  const isCrimson = data?.parity_status === 'crimson';
  const strokeColor = data?.active
    ? '#1D4ED8'
    : isCrimson
    ? '#DC2626'
    : data?.parity_status === 'amber'
    ? '#D97706'
    : '#94A3B8';

  return (
    <g>
      <path
        id={id}
        d={edgePath}
        fill="none"
        stroke={strokeColor}
        strokeWidth={data?.active ? 2.2 : 1.4}
        strokeDasharray={data?.parity_status === 'violet_dashed' ? '5 4' : undefined}
      />
      <circle r="3.2" fill={isCrimson ? '#DC2626' : '#1D4ED8'}>
        <animateMotion dur={isCrimson ? '1.2s' : '2.2s'} repeatCount="indefinite" path={edgePath} />
      </circle>
    </g>
  );
};

const nodeTypes = { veritwinNode: VeriTwinNode };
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

  useEffect(() => {
    if (!graph || !selectedRuleId) return;
    const match = graph.nodes.find((n) => n.data.rule_id === selectedRuleId);
    if (match) {
      setInspectedNode(match.data);
    }
  }, [graph, selectedRuleId]);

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
      <div className="flex-1 flex items-center justify-center text-[13px] text-[#52525B]">
        Loading AST Traceability Graph…
      </div>
    );
  }

  return (
    <div className="flex-1 min-h-0 flex relative overflow-hidden">
      <div className="flex-1 h-full relative">
        {/* Floating Top-Left Mode Switcher */}
        <div className="absolute top-4 left-4 z-10 inline-flex rounded-md border border-[#E4E4E0] bg-[#FFFFFF] p-0.5">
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
                  ? 'bg-[#111111] text-[#FFFFFF]'
                  : 'text-[#52525B] hover:text-[#111111]'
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
            const d = node.data as GraphNodeData;
            setInspectedNode(d);
            onSelectRuleId(d.rule_id);
          }}
          onPaneClick={() => {
            setInspectedNode(null);
            onSelectRuleId(null);
          }}
        >
          <Background variant={BackgroundVariant.Dots} gap={20} size={1} color="#D4D4D0" />
          <Controls />
        </ReactFlow>
      </div>

      {/* Right Slide-Over Inspector Drawer */}
      {inspectedNode && (
        <aside className="w-[460px] shrink-0 h-full bg-[#FFFFFF] border-l border-[#E4E4E0] flex flex-col overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#E4E4E0] flex items-center justify-between bg-[#F2F2EF]">
            <div>
              <div className="font-mono text-[10.5px] uppercase text-[#52525B]">
                {inspectedNode.rule_id} • {inspectedNode.parity_status.toUpperCase()}
              </div>
              <h3 className="text-[14px] font-semibold text-[#111111]">
                {inspectedNode.label}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => {
                setInspectedNode(null);
                onSelectRuleId(null);
              }}
              className="p-1.5 rounded hover:bg-[#E4E4E0] text-[#52525B]"
              aria-label="Close inspector drawer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            <p className="text-[12.5px] text-[#52525B] leading-relaxed">
              {inspectedNode.summary}
            </p>

            {/* Failing Diff & Live Gemini Repair CTA */}
            {inspectedNode.parity_status === 'crimson' && inspectedNode.failing_diff && (
              <div className="rounded-md border border-[#FECACA] bg-[#FEF2F2] p-4 space-y-3">
                <div className="flex items-center gap-2 text-[#B91C1C] font-semibold text-[12.5px]">
                  <AlertTriangle className="w-4 h-4" />
                  <span>Parity Mismatch Detected</span>
                </div>
                <div className="font-mono text-[11.5px] text-[#111111] space-y-1">
                  <div>Field: {inspectedNode.failing_diff.field}</div>
                  <div>Legacy Output: ₹{String(inspectedNode.failing_diff.legacy_val)}</div>
                  <div>Modern Output: ₹{String(inspectedNode.failing_diff.modern_val)}</div>
                </div>

                {repairSteps.length > 0 && (
                  <div className="rounded border border-[#E4E4E0] bg-[#FFFFFF] p-2.5 font-mono text-[11px] text-[#047857] space-y-1">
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
                  className="w-full h-9 rounded-md bg-[#111111] hover:bg-[#27272A] text-[#FFFFFF] text-[12px] font-medium inline-flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  <Wrench className="w-3.5 h-3.5" />
                  <span>
                    {isRepairing ? 'Patching & Re-Verifying 55 Tests…' : 'Generate Verified Fix with Gemini'}
                  </span>
                </button>
              </div>
            )}

            {/* Legacy Code Snippet */}
            <div className="space-y-1.5">
              <div className="font-mono text-[10.5px] uppercase text-[#52525B]">
                Legacy Source (calculate_checkout.py)
              </div>
              <pre className="p-3 rounded-md border border-[#E4E4E0] bg-[#F2F2EF] font-mono text-[11px] text-[#111111] overflow-x-auto leading-relaxed">
                {inspectedNode.legacy_code_snippet}
              </pre>
            </div>

            {/* Modern Code Snippet */}
            <div className="space-y-1.5">
              <div className="font-mono text-[10.5px] uppercase text-[#52525B]">
                Modern Service ({inspectedNode.file_path})
              </div>
              <pre className="p-3 rounded-md border border-[#E4E4E0] bg-[#F2F2EF] font-mono text-[11px] text-[#111111] overflow-x-auto leading-relaxed">
                {inspectedNode.modern_code_snippet}
              </pre>
            </div>
          </div>
        </aside>
      )}
    </div>
  );
};

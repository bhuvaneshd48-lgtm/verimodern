import { useCallback, useEffect, useState } from 'react';
import { FileCheck2 } from 'lucide-react';
import {
  approveDelta,
  approveRules,
  dualRunCheckout,
  extractRules,
  fetchGraph,
  fetchMetrics,
  repairNodeWithGemini,
  runHarness,
  runLoadTest,
  translateMappings,
  updatePlugins,
} from './api';
import type {
  BusinessRule,
  CheckoutPayload,
  GraphNodeData,
  GraphPayload,
  LoadTestResult,
  MetricsResponse,
  ParityDiffResult,
  PluginConfig,
  RuleStatus,
} from './types';
import { ShopTwinStorefront } from './components/ShopTwinStorefront';
import { RuleGuardReview } from './components/RuleGuardReview';
import { DiffGraphView } from './components/DiffGraphView';
import { MetricsDashboard } from './components/MetricsDashboard';
import { AuditExportModal } from './components/AuditExportModal';
import { LandingPage } from './components/LandingPage';

type TabId = 'storefront' | 'ruleguard' | 'graph' | 'metrics';

export function App() {
  const [showLanding, setShowLanding] = useState(true);
  const [activeTab, setActiveTab] = useState<TabId>('storefront');
  const [liveGemini, setLiveGemini] = useState(false);
  const [auditOpen, setAuditOpen] = useState(false);
  const [errorToast, setErrorToast] = useState<string | null>(null);

  const [plugins, setPlugins] = useState<PluginConfig>({
    fraud_scorer_enabled: true,
    pii_redactor_enabled: true,
    async_invoice_enabled: true,
  });
  const [lastCheckout, setLastCheckout] = useState<ParityDiffResult | null>(null);
  const [isExecuting, setIsExecuting] = useState(false);

  const [rules, setRules] = useState<BusinessRule[]>([]);
  const [isTranslating, setIsTranslating] = useState(false);

  const [graph, setGraph] = useState<GraphPayload | null>(null);
  const [selectedRuleId, setSelectedRuleId] = useState<string | null>(null);
  const [isRepairing, setIsRepairing] = useState(false);
  const [repairSteps, setRepairSteps] = useState<string[]>([]);

  const [metrics, setMetrics] = useState<MetricsResponse | null>(null);
  const [loadTest, setLoadTest] = useState<LoadTestResult | null>(null);
  const [isLoadTesting, setIsLoadTesting] = useState(false);
  const [deltas, setDeltas] = useState<ParityDiffResult[]>([]);

  const refreshAll = useCallback(async () => {
    try {
      const [gRes, mRes, rRes, hRes] = await Promise.all([
        fetchGraph(),
        fetchMetrics(),
        extractRules(false),
        runHarness(),
      ]);
      setGraph(gRes);
      setMetrics(mRes);
      setPlugins(mRes.plugins);
      setRules(rRes.rules);
      setDeltas(hRes.results.filter((r) => r.status === 'intentional_delta'));
      setErrorToast(null);
    } catch (err) {
      setErrorToast(
        err instanceof Error
          ? `Backend offline (${err.message}). Start uvicorn on port 8000.`
          : 'Backend unreachable on port 8000.'
      );
    }
  }, []);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  const handleRunCheckout = async (payload: CheckoutPayload) => {
    setIsExecuting(true);
    try {
      const res = await dualRunCheckout(payload);
      setLastCheckout(res.checkout);
      const [gRes, mRes] = await Promise.all([fetchGraph(), fetchMetrics()]);
      setGraph(gRes);
      setMetrics(mRes);
      setErrorToast(null);
    } catch (err) {
      setErrorToast(err instanceof Error ? err.message : 'Checkout execution failed');
    } finally {
      setIsExecuting(false);
    }
  };

  const handleInspectRule = (ruleId: string) => {
    setSelectedRuleId(ruleId);
    setActiveTab('graph');
  };

  const handleRuleStatusChange = (ruleId: string, status: RuleStatus) => {
    setRules((prev) => prev.map((r) => (r.rule_id === ruleId ? { ...r, status } : r)));
  };

  const handleLockAndTranslate = async () => {
    setIsTranslating(true);
    try {
      await approveRules(rules.map((r) => ({ rule_id: r.rule_id, status: r.status })));
      await translateMappings(liveGemini);
      await refreshAll();
      setActiveTab('graph');
    } catch (err) {
      setErrorToast(err instanceof Error ? err.message : 'Translation failed');
    } finally {
      setIsTranslating(false);
    }
  };

  const handleRepairRule = async (nodeData: GraphNodeData) => {
    setIsRepairing(true);
    setRepairSteps([]);
    try {
      const res = await repairNodeWithGemini({
        rule_id: nodeData.rule_id,
        failing_payload: nodeData.failing_payload,
        field_diffs: nodeData.failing_diff ? [nodeData.failing_diff] : [],
      });
      setRepairSteps(res.repair.steps);
      setGraph(res.graph);
      const [mRes, hRes] = await Promise.all([fetchMetrics(), runHarness()]);
      setMetrics(mRes);
      setDeltas(hRes.results.filter((r) => r.status === 'intentional_delta'));
    } catch (err) {
      setErrorToast(err instanceof Error ? err.message : 'Repair failed');
    } finally {
      setIsRepairing(false);
    }
  };

  const handleTogglePlugin = async (key: keyof PluginConfig) => {
    const next = { ...plugins, [key]: !plugins[key] };
    setPlugins(next);
    try {
      await updatePlugins(next);
      const gRes = await fetchGraph();
      setGraph(gRes);
    } catch (err) {
      setErrorToast(err instanceof Error ? err.message : 'Plugin update failed');
    }
  };

  const handleRunLoadTest = async () => {
    setIsLoadTesting(true);
    try {
      const res = await runLoadTest(1000);
      setLoadTest(res);
    } catch (err) {
      setErrorToast(err instanceof Error ? err.message : 'Load test failed');
    } finally {
      setIsLoadTesting(false);
    }
  };

  const handleApproveDelta = async (testId: string, approved: boolean) => {
    await approveDelta(testId, approved);
    setDeltas((prev) =>
      prev.map((d) => (d.test_id === testId ? { ...d, human_approved: approved } : d))
    );
    const mRes = await fetchMetrics();
    setMetrics(mRes);
  };

  const parityPct = graph?.parity_pct ?? metrics?.parity_pct ?? 100;
  const mismatches = graph?.mismatch_count ?? metrics?.mismatches ?? 0;

  if (showLanding) {
    return <LandingPage onEnterWorkbench={() => setShowLanding(false)} />;
  }

  return (
    <div className="h-screen flex flex-col bg-[#F9F9F8] text-[#111111] overflow-hidden">
      {/* Persistent Top Instrument Bar */}
      <header className="h-14 shrink-0 bg-[#FFFFFF] border-b border-[#E4E4E0] px-5 flex items-center justify-between gap-4">
        {/* Left — Brand Mark */}
        <button
          type="button"
          onClick={() => setShowLanding(true)}
          className="flex items-center gap-2.5 shrink-0 focus:outline-none hover:opacity-80 transition-opacity"
          title="Return to VeriTwin Landing Page"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect x="3" y="3" width="11" height="11" stroke="#111111" strokeWidth="1.8" />
            <rect x="10" y="10" width="11" height="11" stroke="#1D4ED8" strokeWidth="1.8" />
          </svg>
          <span className="font-bold text-[14px] tracking-tight text-[#111111]">VeriTwin</span>
          <span className="text-[#9CA3AF]">/</span>
          <span className="font-mono text-[12px] text-[#52525B]">ShopTwin Checkout</span>
        </button>

        {/* Center — 4 Synchronized Tabs */}
        <nav className="flex items-center gap-6 h-full" aria-label="Workspace Tabs">
          {(
            [
              { id: 'storefront', label: '01. Live Storefront' },
              { id: 'ruleguard', label: '02. RuleGuard' },
              { id: 'graph', label: '03. Diff Graph' },
              { id: 'metrics', label: '04. Metrics & Plugins' },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`h-full px-1 text-[12.5px] font-medium border-b-2 transition-colors duration-150 ${
                  active
                    ? 'border-[#111111] text-[#111111]'
                    : 'border-transparent text-[#52525B] hover:text-[#111111]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        {/* Right — Live Telemetry Controls */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              if (mismatches > 0) {
                setSelectedRuleId('BANK_OFFER_03');
                setActiveTab('graph');
              }
            }}
            className={`h-8 px-3 rounded-md border font-mono text-[11px] inline-flex items-center gap-2 ${
              mismatches > 0
                ? 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]'
                : 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                mismatches > 0 ? 'bg-[#B91C1C] animate-pulse' : 'bg-[#047857]'
              }`}
            />
            <span>
              {mismatches > 0
                ? `${parityPct.toFixed(1)}% MATCH · ${mismatches} DRIFT`
                : '100% PARITY · 0.00 DRIFT'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setLiveGemini((v) => !v)}
            className="h-8 px-2.5 rounded-md border border-[#E4E4E0] bg-[#F2F2EF] font-mono text-[11px] text-[#111111]"
          >
            {liveGemini ? 'LIVE GEMINI' : 'CACHE'}
          </button>

          <button
            type="button"
            onClick={() => setAuditOpen(true)}
            className="h-8 px-3 rounded-md border border-[#E4E4E0] bg-[#FFFFFF] hover:bg-[#F2F2EF] text-[12px] font-medium inline-flex items-center gap-1.5"
          >
            <FileCheck2 className="w-3.5 h-3.5 text-[#047857]" />
            <span>Audit Certificate</span>
          </button>
        </div>
      </header>

      {errorToast && (
        <div className="bg-[#FEF2F2] border-b border-[#FECACA] px-5 py-2 text-[12px] font-mono text-[#B91C1C] flex items-center justify-between">
          <span>{errorToast}</span>
          <button type="button" onClick={() => setErrorToast(null)} className="underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Active Workspace Tab */}
      <main className="flex-1 min-h-0 flex flex-col overflow-hidden">
        {activeTab === 'storefront' && (
          <ShopTwinStorefront
            plugins={plugins}
            lastCheckout={lastCheckout}
            isExecuting={isExecuting}
            onRunCheckout={handleRunCheckout}
            onInspectRuleInGraph={handleInspectRule}
          />
        )}
        {activeTab === 'ruleguard' && (
          <RuleGuardReview
            rules={rules}
            onChangeStatus={handleRuleStatusChange}
            onLockAndTranslate={handleLockAndTranslate}
            isTranslating={isTranslating}
          />
        )}
        {activeTab === 'graph' && (
          <DiffGraphView
            graph={graph}
            selectedRuleId={selectedRuleId}
            onSelectRuleId={setSelectedRuleId}
            onRepairRule={handleRepairRule}
            isRepairing={isRepairing}
            repairSteps={repairSteps}
          />
        )}
        {activeTab === 'metrics' && (
          <MetricsDashboard
            metrics={metrics}
            loadTest={loadTest}
            isLoadTesting={isLoadTesting}
            onRunLoadTest={handleRunLoadTest}
            plugins={plugins}
            onTogglePlugin={handleTogglePlugin}
            deltas={deltas}
            onApproveDelta={handleApproveDelta}
          />
        )}
      </main>

      <AuditExportModal
        open={auditOpen}
        onClose={() => setAuditOpen(false)}
        metrics={metrics}
        plugins={plugins}
      />
    </div>
  );
}

export default App;

import { useCallback, useEffect, useState } from 'react';
import { FileCheck2, RotateCcw, Sun, Moon, Loader2 } from 'lucide-react';
import {
  approveDelta,
  approveRules,
  dualRunCheckout,
  extractRules,
  fetchGraph,
  fetchMetrics,
  repairNodeWithGemini,
  resetDemoBug,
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
import { JudgeBenchmarkStrip } from './components/JudgeBenchmarkStrip';
import { VeriModernCopilot } from './components/VeriModernCopilot';

type TabId = 'storefront' | 'ruleguard' | 'graph' | 'metrics';
type ThemeMode = 'light' | 'dark';

function getInitialTheme(): ThemeMode {
  try {
    return window.localStorage.getItem('verimodern-shoptwin-theme') === 'dark'
      ? 'dark'
      : 'light';
  } catch {
    return 'light';
  }
}

export function App() {
  const [showLanding, setShowLanding] = useState(true);
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);
  const [activeTab, setActiveTab] = useState<TabId>('storefront');
  const [liveGemini, setLiveGemini] = useState(false);
  const [auditOpen, setAuditOpen] = useState(false);
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [errorToast, setErrorToast] = useState<string | null>(null);
  const [isResettingBug, setIsResettingBug] = useState(false);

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

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      window.localStorage.setItem('verimodern-shoptwin-theme', theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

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
      // Smoothly open Split-Screen Modernization Briefing 800ms after reaching 100% parity
      if (res.after_parity_pct >= 100) {
        window.setTimeout(() => {
          setCopilotOpen(true);
        }, 800);
      }
    } catch (err) {
      setErrorToast(err instanceof Error ? err.message : 'Repair failed');
    } finally {
      setIsRepairing(false);
    }
  };

  const handleResetDemoBug = async () => {
    setIsResettingBug(true);
    setRepairSteps([]);
    try {
      const res = await resetDemoBug();
      setGraph(res.graph);
      setSelectedRuleId('BANK_OFFER_03');
      const [mRes, hRes] = await Promise.all([fetchMetrics(), runHarness()]);
      setMetrics(mRes);
      setDeltas(hRes.results.filter((r) => r.status === 'intentional_delta'));
      setErrorToast(null);
      setActiveTab('graph');
    } catch (err) {
      setErrorToast(err instanceof Error ? err.message : 'Demo reset failed');
    } finally {
      setIsResettingBug(false);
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

  if (showLanding) {
    return <LandingPage onEnterWorkbench={() => setShowLanding(false)} />;
  }

  return (
    <div className="h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)] overflow-hidden transition-colors duration-150">
      {/* Persistent Top Instrument Bar */}
      <header className="h-14 shrink-0 bg-[var(--bg-surface)] border-b border-[var(--border)] px-5 flex items-center justify-between gap-4 transition-colors duration-150">
        {/* Left — Brand Mark + ShopTwin Edition */}
        <button
          type="button"
          onClick={() => setShowLanding(true)}
          className="flex items-center gap-2.5 shrink-0 focus:outline-none hover:opacity-85 transition-opacity"
          title="End-to-End Legacy Modernization & Live Dual-Execution Proof"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect
              x="3"
              y="3"
              width="11"
              height="11"
              stroke="var(--text-primary)"
              strokeWidth="1.8"
            />
            <rect
              x="10"
              y="10"
              width="11"
              height="11"
              stroke="var(--cobalt)"
              strokeWidth="1.8"
            />
          </svg>
          <span className="font-bold text-[14.5px] tracking-tight text-[var(--text-primary)]">
            VeriModern
          </span>
          <span className="font-mono text-[10px] font-medium px-2 py-0.5 rounded border border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]">
            ShopTwin Edition
          </span>
        </button>

        {/* Center — 4 Synchronized Tabs */}
        <nav className="flex items-center gap-5 h-full" aria-label="Workspace Tabs">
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
                className={`h-full px-1 text-[12.5px] font-medium border-b-2 transition-colors duration-150 whitespace-nowrap ${
                  active
                    ? 'border-[var(--cobalt)] text-[var(--text-primary)]'
                    : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        {/* Right — Reset Demo Bug, Theme Toggle, Engine Switch, Audit Export */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleResetDemoBug}
            disabled={isResettingBug}
            title="Restore the seeded BANK_OFFER_03 (HDFC10) mismatch bug for live demo"
            className="h-8 px-2.5 rounded-md border border-[var(--crimson-border)] bg-[var(--crimson-soft)] hover:opacity-90 text-[var(--crimson)] text-[11.5px] font-medium inline-flex items-center gap-1.5 disabled:opacity-60 transition-opacity whitespace-nowrap"
          >
            {isResettingBug ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RotateCcw className="w-3.5 h-3.5" />
            )}
            <span>Reset Demo Bug</span>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
            title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
            className="w-8 h-8 rounded-md border border-[var(--border)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center justify-center transition-colors"
          >
            {theme === 'light' ? (
              <Moon className="w-3.5 h-3.5" />
            ) : (
              <Sun className="w-3.5 h-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setLiveGemini((v) => !v)}
            className="h-8 px-2.5 rounded-md border border-[var(--border)] bg-[var(--bg-elevated)] font-mono text-[10.5px] text-[var(--text-primary)] whitespace-nowrap"
          >
            {liveGemini ? 'LIVE GEMINI' : 'CACHE'}
          </button>

          <button
            type="button"
            onClick={() => setAuditOpen(true)}
            className="h-8 px-3 rounded-md border border-[var(--border)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] text-[var(--text-primary)] text-[11.5px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <FileCheck2 className="w-3.5 h-3.5 text-[var(--emerald)]" />
            <span>Audit Export</span>
          </button>
        </div>
      </header>

      {/* Top-Level 5-Metric Live Judge Benchmark Strip */}
      <JudgeBenchmarkStrip
        metrics={metrics}
        graph={graph}
        loadTest={loadTest}
        isLoadTesting={isLoadTesting}
        onRunLoadTest={() => {
          setActiveTab('metrics');
          void handleRunLoadTest();
        }}
        onInspectMismatch={() => {
          setSelectedRuleId('BANK_OFFER_03');
          setActiveTab('graph');
        }}
      />

      {errorToast && (
        <div className="bg-[var(--crimson-soft)] border-b border-[var(--crimson-border)] px-5 py-2 text-[12px] font-mono text-[var(--crimson)] flex items-center justify-between">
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
            onInspectMismatch={() => {
              setSelectedRuleId('BANK_OFFER_03');
              setActiveTab('graph');
            }}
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

      <VeriModernCopilot
        open={copilotOpen}
        onOpen={() => setCopilotOpen(true)}
        onClose={() => setCopilotOpen(false)}
        metrics={metrics}
        graph={graph}
        loadTest={loadTest}
        isLoadTesting={isLoadTesting}
        onRunLoadTest={handleRunLoadTest}
        plugins={plugins}
        rules={rules}
      />
    </div>
  );
}

export default App;

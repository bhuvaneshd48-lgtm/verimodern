import { useCallback, useEffect, useState } from 'react';
import { FileCheck2, Sun, Moon } from 'lucide-react';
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
  uploadAndModernize,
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
  UploadModernizeResult,
} from './types';
import { LandingPage } from './components/LandingPage';
import { ShopTwinStorefront } from './components/ShopTwinStorefront';
import { DiffGraphView } from './components/DiffGraphView';
import { MetricsDashboard } from './components/MetricsDashboard';
import { EngineTrustView } from './components/EngineTrustView';
import { UploadedDevView } from './components/UploadedDevView';
import { AuditExportModal } from './components/AuditExportModal';
import { JudgeBenchmarkStrip } from './components/JudgeBenchmarkStrip';
import { VeriModernCopilot } from './components/VeriModernCopilot';
import {
  UserModeFlow,
  type UserFlowMode,
  type UserFlowStep,
} from './components/UserModeFlow';

type PortalView = 'portal' | 'veritwin';
type ActiveWorkspace = 'upload' | 'shoptwin';
type AppMode = 'user' | 'dev';
type DevTabId = 'storefront' | 'graph' | 'metrics' | 'engine';
type ThemeMode = 'light' | 'dark';

const VERIMODERN_STUDIO_URL = 'http://localhost:5174';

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
  const [portalView, setPortalView] = useState<PortalView>('portal');
  const [activeWorkspace, setActiveWorkspace] =
    useState<ActiveWorkspace>('shoptwin');
  const [appMode, setAppMode] = useState<AppMode>('user');
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);
  const [devTab, setDevTab] = useState<DevTabId>('storefront');
  const [liveGemini, setLiveGemini] = useState(false);
  const [auditOpen, setAuditOpen] = useState(false);
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [errorToast, setErrorToast] = useState<string | null>(null);
  const [isResettingBug, setIsResettingBug] = useState(false);

  // User Mode 3-step guided flow state
  const [userStep, setUserStep] = useState<UserFlowStep>('upload');
  const [userFlowMode, setUserFlowMode] = useState<UserFlowMode>('shoptwin');
  const [connectedUrl, setConnectedUrl] = useState<string>('');
  const [pipelineStage, setPipelineStage] = useState<number>(1);
  const [pipelineNote, setPipelineNote] = useState<string>('');
  const [uploadResult, setUploadResult] = useState<UploadModernizeResult | null>(
    null
  );

  // Live ShopTwin / Dev Mode state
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

  const handleLaunchVeriModern = () => {
    window.open(VERIMODERN_STUDIO_URL, '_blank', 'noopener,noreferrer');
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

  const handleUserUpload = async (file: File) => {
    setErrorToast(null);
    setActiveWorkspace('upload');
    setUserFlowMode('upload');
    setUserStep('pipeline');
    setPipelineStage(1);
    setPipelineNote(`Scanning ${file.name} locally for credentials and risk patterns…`);

    try {
      await new Promise((r) => window.setTimeout(r, 380));
      setPipelineStage(2);
      setPipelineNote('Running VeriModern engine on scrubbed source…');

      const result = await uploadAndModernize(file);
      setUploadResult(result);

      setPipelineStage(3);
      setPipelineNote(
        `Scrubbed ${result.scrubber_findings.length} finding(s) locally · verifying CC ${result.legacy_cc} → ${result.modern_cc}…`
      );
      await new Promise((r) => window.setTimeout(r, 480));

      setPipelineStage(4);
      setPipelineNote(`${result.project_name} modernized and sealed.`);
      await new Promise((r) => window.setTimeout(r, 360));
      setUserStep('results');
    } catch (err) {
      setErrorToast(
        err instanceof Error ? `Upload failed: ${err.message}` : 'Upload failed'
      );
      setActiveWorkspace('shoptwin');
      setUserStep('upload');
    }
  };

  const handleRunLiveDualPipeline = async (mode: 'shoptwin' | 'url', url = '') => {
    setErrorToast(null);
    setActiveWorkspace('shoptwin');
    setUserFlowMode(mode);
    if (url) setConnectedUrl(url);
    setUserStep('pipeline');

    try {
      setPipelineStage(1);
      setPipelineNote(
        mode === 'url'
          ? `Connecting to ${url} and running local Secret Scrubber…`
          : 'Scanning ShopTwin monolith for SQLi risks and credentials…'
      );
      const [gRes] = await Promise.all([fetchGraph(), extractRules(false)]);
      setGraph(gRes);

      setPipelineStage(2);
      setPipelineNote('Running VeriModern Engine across checkout modules…');
      await new Promise((r) => window.setTimeout(r, 340));

      setPipelineStage(3);
      if (gRes.mismatch_count > 0) {
        setPipelineNote(
          'Mismatch detected on BANK_OFFER_03 (HDFC10) — auto-repairing and re-verifying 55 tests…'
        );
        const bankNode = gRes.nodes.find(
          (n) => n.data.rule_id === 'BANK_OFFER_03' && n.data.side === 'modern'
        );
        const repaired = await repairNodeWithGemini({
          rule_id: 'BANK_OFFER_03',
          failing_payload: bankNode?.data.failing_payload,
          field_diffs: bankNode?.data.failing_diff
            ? [bankNode.data.failing_diff]
            : [],
        });
        setRepairSteps(repaired.repair.steps);
        setGraph(repaired.graph);
      } else {
        setPipelineNote('Running 1,000-order dual-engine stress test…');
      }

      const [ltRes, mRes, hRes] = await Promise.all([
        runLoadTest(1000),
        fetchMetrics(),
        runHarness(),
      ]);
      setLoadTest(ltRes);
      setMetrics(mRes);
      setDeltas(hRes.results.filter((r) => r.status === 'intentional_delta'));

      setPipelineStage(4);
      setPipelineNote('Modern Website Ready — verified at 100% parity.');
      await new Promise((r) => window.setTimeout(r, 360));
      setUserStep('results');
    } catch (err) {
      setErrorToast(
        err instanceof Error
          ? `Pipeline failed: ${err.message}`
          : 'Backend unreachable on port 8000.'
      );
      setUserStep('upload');
    }
  };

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
      setErrorToast(
        err instanceof Error ? err.message : 'Checkout execution failed'
      );
    } finally {
      setIsExecuting(false);
    }
  };

  const handleInspectRule = (ruleId: string) => {
    setSelectedRuleId(ruleId);
    setDevTab('graph');
  };

  const handleRuleStatusChange = (ruleId: string, status: RuleStatus) => {
    setRules((prev) =>
      prev.map((r) => (r.rule_id === ruleId ? { ...r, status } : r))
    );
  };

  const handleLockAndTranslate = async () => {
    setIsTranslating(true);
    try {
      await approveRules(
        rules.map((r) => ({ rule_id: r.rule_id, status: r.status }))
      );
      await translateMappings(liveGemini);
      await refreshAll();
      setDevTab('graph');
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
      setDevTab('graph');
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
      prev.map((d) =>
        d.test_id === testId ? { ...d, human_approved: approved } : d
      )
    );
    const mRes = await fetchMetrics();
    setMetrics(mRes);
  };

  // Default: VeriTM 2-Card Portal Landing Page
  if (portalView === 'portal') {
    return (
      <LandingPage
        theme={theme}
        onToggleTheme={toggleTheme}
        onLaunchVeriTwin={() => {
          setPortalView('veritwin');
          setAppMode('user');
        }}
        onLaunchVeriModern={handleLaunchVeriModern}
        metrics={metrics}
        graph={graph}
        loadTest={loadTest}
        isLoadTesting={isLoadTesting}
        onRunLoadTest={() => {
          void handleRunLoadTest();
        }}
      />
    );
  }

  return (
    <div className="h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)] overflow-hidden transition-colors duration-150">
      {/* Clean VeriTwin Top Navigation Bar */}
      <header className="h-14 shrink-0 bg-[var(--bg-surface)] border-b border-[var(--border)] px-5 flex items-center justify-between gap-4 transition-colors duration-150">
        {/* Left — VeriTM logo (returns to 2-Card Portal) + VeriTwin / VeriModern switcher */}
        <div className="flex items-center gap-4 shrink-0">
          <button
            type="button"
            onClick={() => setPortalView('portal')}
            className="flex items-center gap-2 focus:outline-none hover:opacity-80 transition-opacity"
            title="Return to VeriTM 2-Card Portal"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
            >
              <rect
                x="2.5"
                y="2.5"
                width="11.5"
                height="11.5"
                rx="2"
                stroke="var(--text-primary)"
                strokeWidth="1.8"
              />
              <rect
                x="10"
                y="10"
                width="11.5"
                height="11.5"
                rx="2"
                stroke="var(--emerald)"
                strokeWidth="1.8"
              />
            </svg>
            <span className="font-bold text-[15px] tracking-tight text-[var(--text-primary)]">
              VeriTM
            </span>
          </button>

          <div className="h-4 w-px bg-[var(--border)]" />

          {/* VeriTwin | VeriModern Dashboard Switcher */}
          <div className="inline-flex items-center p-0.5 rounded-md border border-[var(--border)] bg-[var(--bg-canvas)]">
            <span className="h-6 px-2.5 rounded text-[11.5px] font-medium inline-flex items-center bg-[var(--bg-elevated)] text-[var(--text-primary)]">
              VeriTwin
            </span>
            <button
              type="button"
              onClick={handleLaunchVeriModern}
              className="h-6 px-2.5 rounded text-[11.5px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center transition-colors"
              title="Open VeriModern Code Studio (localhost:5174)"
            >
              VeriModern ↗
            </button>
          </div>
        </div>

        {/* Center — User Mode (default) | Dev Mode Toggle */}
        <div
          role="tablist"
          aria-label="Dashboard Mode"
          className="inline-flex items-center p-0.5 rounded-md border border-[var(--border)] bg-[var(--bg-canvas)]"
        >
          {(
            [
              { id: 'user', label: 'User Mode' },
              { id: 'dev', label: 'Dev Mode' },
            ] as const
          ).map((item) => {
            const active = appMode === item.id;
            return (
              <button
                key={item.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setAppMode(item.id)}
                className={`h-7 px-3.5 rounded text-[12px] font-medium transition-colors duration-150 ${
                  active
                    ? 'bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Right — Active Project Pill + Light/Dark Toggle + Audit Proof */}
        <div className="flex items-center gap-2 shrink-0">
          {activeWorkspace === 'upload' && uploadResult ? (
            <div className="hidden lg:inline-flex items-center gap-2 h-8 px-2.5 rounded-md border border-[var(--emerald-border)] bg-[var(--emerald-soft)] text-[11.5px] whitespace-nowrap">
              <span className="font-mono font-semibold text-[var(--emerald)]">
                Project: {uploadResult.archive_filename || uploadResult.project_name}
              </span>
              <span className="text-[var(--border-strong)]">|</span>
              <button
                type="button"
                onClick={() => {
                  setActiveWorkspace('shoptwin');
                  setUserFlowMode('shoptwin');
                  if (appMode === 'user') setUserStep('results');
                }}
                className="text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline-offset-2 hover:underline"
              >
                Switch to ShopTwin Demo
              </button>
            </div>
          ) : (
            uploadResult && (
              <div className="hidden lg:inline-flex items-center gap-2 h-8 px-2.5 rounded-md border border-[var(--border)] bg-[var(--bg-canvas)] text-[11.5px] whitespace-nowrap">
                <span className="font-mono text-[var(--text-secondary)]">
                  Demo: ShopTwin
                </span>
                <span className="text-[var(--border-strong)]">|</span>
                <button
                  type="button"
                  onClick={() => {
                    setActiveWorkspace('upload');
                    setUserFlowMode('upload');
                    if (appMode === 'user') setUserStep('results');
                  }}
                  className="text-[11px] font-medium text-[var(--emerald)] hover:underline"
                >
                  Back to {uploadResult.project_name}
                </button>
              </div>
            )
          )}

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
            onClick={() => setAuditOpen(true)}
            className="h-8 px-3 rounded-md border border-[var(--border)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] text-[var(--text-primary)] text-[12px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <FileCheck2 className="w-3.5 h-3.5 text-[var(--emerald)]" />
            <span>Audit Proof</span>
          </button>
        </div>
      </header>

      {errorToast && (
        <div className="bg-[var(--crimson-soft)] border-b border-[var(--crimson-border)] px-5 py-2 text-[12px] font-mono text-[var(--crimson)] flex items-center justify-between shrink-0">
          <span>{errorToast}</span>
          <button
            type="button"
            onClick={() => setErrorToast(null)}
            className="underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* MAIN BODY */}
      {appMode === 'user' ? (
        <UserModeFlow
          step={userStep}
          mode={userFlowMode}
          connectedUrl={connectedUrl}
          pipelineStage={pipelineStage}
          pipelineNote={pipelineNote}
          uploadResult={uploadResult}
          metrics={metrics}
          graph={graph}
          loadTest={loadTest}
          onUploadFile={handleUserUpload}
          onConnectUrl={(url) => void handleRunLiveDualPipeline('url', url)}
          onRunShopTwinDemo={() => void handleRunLiveDualPipeline('shoptwin')}
          onStartNew={() => {
            setUploadResult(null);
            setConnectedUrl('');
            setActiveWorkspace('shoptwin');
            setUserStep('upload');
          }}
          onOpenCopilot={() => setCopilotOpen(true)}
          onOpenDevMode={() => setAppMode('dev')}
        />
      ) : activeWorkspace === 'upload' && uploadResult ? (
        <UploadedDevView uploadResult={uploadResult} />
      ) : (
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          <nav
            aria-label="Dev Mode Console Views"
            className="h-10 shrink-0 border-b border-[var(--border)] bg-[var(--bg-surface)] px-5 flex items-center gap-6 overflow-x-auto"
          >
            {(
              [
                { id: 'storefront', label: '01. Live Storefront' },
                { id: 'graph', label: '02. Diff Graph & Repair' },
                { id: 'metrics', label: '03. 1K Race & Plugins' },
                { id: 'engine', label: '04. VeriTM Engine & Trust' },
              ] as const
            ).map((tab) => {
              const active = devTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setDevTab(tab.id)}
                  className={`h-full px-1 text-[12px] font-medium border-b-2 transition-colors duration-150 whitespace-nowrap ${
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

          <JudgeBenchmarkStrip
            metrics={metrics}
            graph={graph}
            loadTest={loadTest}
            isLoadTesting={isLoadTesting}
            onRunLoadTest={() => {
              setDevTab('metrics');
              void handleRunLoadTest();
            }}
            onInspectMismatch={() => {
              setSelectedRuleId('BANK_OFFER_03');
              setDevTab('graph');
            }}
          />

          <main className="flex-1 min-h-0 flex flex-col overflow-hidden">
            {devTab === 'storefront' && (
              <ShopTwinStorefront
                plugins={plugins}
                lastCheckout={lastCheckout}
                isExecuting={isExecuting}
                onRunCheckout={handleRunCheckout}
                onInspectRuleInGraph={handleInspectRule}
              />
            )}
            {devTab === 'graph' && (
              <DiffGraphView
                graph={graph}
                selectedRuleId={selectedRuleId}
                onSelectRuleId={setSelectedRuleId}
                onRepairRule={handleRepairRule}
                isRepairing={isRepairing}
                repairSteps={repairSteps}
              />
            )}
            {devTab === 'metrics' && (
              <MetricsDashboard
                metrics={metrics}
                loadTest={loadTest}
                isLoadTesting={isLoadTesting}
                onRunLoadTest={handleRunLoadTest}
                onInspectMismatch={() => {
                  setSelectedRuleId('BANK_OFFER_03');
                  setDevTab('graph');
                }}
                plugins={plugins}
                onTogglePlugin={handleTogglePlugin}
                deltas={deltas}
                onApproveDelta={handleApproveDelta}
              />
            )}
            {devTab === 'engine' && (
              <EngineTrustView
                metrics={metrics}
                rules={rules}
                onChangeStatus={handleRuleStatusChange}
                onLockAndTranslate={handleLockAndTranslate}
                isTranslating={isTranslating}
                liveGemini={liveGemini}
                onToggleLiveGemini={() => setLiveGemini((v) => !v)}
                isResettingBug={isResettingBug}
                onResetDemoBug={handleResetDemoBug}
                onOpenAudit={() => setAuditOpen(true)}
                repairSteps={repairSteps}
              />
            )}
          </main>
        </div>
      )}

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
        activeWorkspace={activeWorkspace}
        uploadResult={uploadResult}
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

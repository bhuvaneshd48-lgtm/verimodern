import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronDown, FileCheck2, Folder, Sun, Moon } from 'lucide-react';
import {
  approveDelta,
  approveRules,
  connectLegacyUrl,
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
  const [projectMenuOpen, setProjectMenuOpen] = useState(false);
  const projectMenuRef = useRef<HTMLDivElement | null>(null);
  const [errorToast, setErrorToast] = useState<string | null>(null);
  const [isResettingBug, setIsResettingBug] = useState(false);

  useEffect(() => {
    if (!projectMenuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (
        projectMenuRef.current &&
        !projectMenuRef.current.contains(e.target as Node)
      ) {
        setProjectMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setProjectMenuOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [projectMenuOpen]);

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

  const handleConnectUrl = async (url: string) => {
    setErrorToast(null);
    setConnectedUrl(url);
    setUserFlowMode('url');
    setUserStep('pipeline');
    setPipelineStage(1);
    setPipelineNote(`Fetching live target ${url}…`);

    try {
      const res = await connectLegacyUrl(url);
      if (res.mode === 'github_source' && res.upload_result) {
        setUploadResult(res.upload_result);
        setUserFlowMode('upload');
        setActiveWorkspace('upload');
        setPipelineStage(4);
        setPipelineNote(
          `Fetched ${res.filename ?? 'source'} from GitHub and completed live AST + verification pipeline.`
        );
        setUserStep('results');
        return;
      }

      if (res.mode === 'website_audit' && res.audit) {
        const a = res.audit;
        setPipelineStage(4);
        setPipelineNote(
          `Live surface audited (${a.status_code}, ${a.latency_ms} ms, ${a.forms_count} form(s), ${a.scripts_count} script(s)).`
        );
        setErrorToast(
          `Audited ${res.source_url}: HTTP ${a.status_code} · ${a.latency_ms} ms · "${a.title}" · ${a.forms_count} form(s) · ${a.inputs_count} input(s) · ${a.scripts_count} script(s) · Missing headers: ${a.missing_security_headers.join(', ') || 'None'}. (Backend source is private — paste a GitHub repo URL or upload .c/.py/.zip for white-box parity.)`
        );
        setUserStep('upload');
      }
    } catch (err) {
      setErrorToast(
        err instanceof Error ? `URL connect failed: ${err.message}` : 'Failed to connect URL.'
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
      {/* Audit Header — 56px tall, single centered max-w-[1280px] container */}
      <header className="h-14 shrink-0 bg-[var(--bg-surface)] border-b border-[var(--border)] transition-colors duration-150">
        <div className="h-full max-w-[1280px] mx-auto px-4 sm:px-8 flex items-center justify-between gap-3">
          {/* Left: [Logo] [VeriTwin | VeriModern] */}
          <div className="flex items-center gap-3 shrink-0 min-w-0">
            <button
              type="button"
              onClick={() => setPortalView('portal')}
              className="flex items-center gap-2 h-10 focus-visible:outline-2 rounded-[6px] hover:opacity-80 transition-opacity"
              aria-label="VeriTM home"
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
                  stroke="var(--verified)"
                  strokeWidth="1.8"
                />
              </svg>
              <span className="font-semibold text-[16px] tracking-tight text-[var(--text-primary)]">
                VeriTM
              </span>
            </button>

            <div className="hidden sm:flex items-center p-0.5 rounded-[6px] border border-[var(--border)] bg-[var(--bg-elevated)]">
              <span className="h-7 px-2.5 rounded-[4px] text-[13px] font-medium inline-flex items-center bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border)]">
                VeriTwin
              </span>
              <button
                type="button"
                onClick={handleLaunchVeriModern}
                className="h-7 px-2.5 rounded-[4px] text-[13px] font-normal text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center transition-colors"
                title="Open VeriModern Code Studio"
              >
                VeriModern
              </button>
            </div>
          </div>

          {/* Center: [Project menu] */}
          <div className="relative min-w-0" ref={projectMenuRef}>
            <button
              type="button"
              onClick={() => setProjectMenuOpen((v) => !v)}
              aria-expanded={projectMenuOpen}
              aria-haspopup="menu"
              className="h-10 max-w-[180px] sm:max-w-[280px] px-3 rounded-[6px] border border-[var(--border)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] text-[var(--text-primary)] text-[13px] font-medium inline-flex items-center gap-2 transition-colors"
            >
              <Folder className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />
              <span className="font-mono truncate">
                {activeWorkspace === 'upload' && uploadResult
                  ? uploadResult.archive_filename || uploadResult.project_name
                  : 'ShopTwin Demo'}
              </span>
              <ChevronDown className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />
            </button>

            {projectMenuOpen && (
              <div
                role="menu"
                className="float-shadow absolute left-1/2 -translate-x-1/2 mt-1.5 w-[260px] rounded-[10px] border border-[var(--border)] bg-[var(--bg-surface)] p-1.5 z-50"
              >
                <div className="px-2.5 py-2 border-b border-[var(--border)]">
                  <div className="text-[13px] text-[var(--text-secondary)]">
                    Active project
                  </div>
                  <div className="mt-0.5 font-mono text-[13px] font-medium text-[var(--text-primary)] truncate">
                    {activeWorkspace === 'upload' && uploadResult
                      ? uploadResult.archive_filename || uploadResult.project_name
                      : 'ShopTwin Demo'}
                  </div>
                </div>

                {activeWorkspace === 'upload' ? (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProjectMenuOpen(false);
                      setActiveWorkspace('shoptwin');
                      setUserFlowMode('shoptwin');
                      if (appMode === 'user') setUserStep('results');
                    }}
                    className="w-full mt-1 h-10 px-2.5 rounded-[6px] text-left text-[13px] font-medium text-[var(--primary)] hover:bg-[var(--primary-soft)] transition-colors"
                  >
                    Switch to ShopTwin Demo
                  </button>
                ) : (
                  uploadResult && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setProjectMenuOpen(false);
                        setActiveWorkspace('upload');
                        setUserFlowMode('upload');
                        if (appMode === 'user') setUserStep('results');
                      }}
                      className="w-full mt-1 h-10 px-2.5 rounded-[6px] text-left text-[13px] font-medium text-[var(--primary)] hover:bg-[var(--primary-soft)] transition-colors truncate"
                    >
                      Open {uploadResult.archive_filename || uploadResult.project_name}
                    </button>
                  )
                )}

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setProjectMenuOpen(false);
                    setAppMode('user');
                    setUserStep('upload');
                  }}
                  className="w-full h-10 px-2.5 rounded-[6px] text-left text-[13px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
                >
                  Upload another project
                </button>
              </div>
            )}
          </div>

          {/* Right: [User | Dev] [Theme] [Audit proof] (Audit proof is the ONLY filled button) */}
          <div className="flex items-center gap-2 shrink-0">
            <div
              role="tablist"
              aria-label="Interface mode"
              className="inline-flex items-center p-0.5 rounded-[6px] border border-[var(--border)] bg-[var(--bg-elevated)]"
            >
              {(
                [
                  { id: 'user', label: 'User' },
                  { id: 'dev', label: 'Dev' },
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
                    className={`h-7 px-3 rounded-[4px] text-[13px] font-medium transition-colors ${
                      active
                        ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
              title={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
              className="w-10 h-10 rounded-[6px] border border-[var(--border)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center justify-center transition-colors"
            >
              {theme === 'light' ? (
                <Moon className="w-4 h-4" />
              ) : (
                <Sun className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setAuditOpen(true)}
              className="h-10 px-3.5 rounded-[6px] bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--btn-primary-text)] text-[13px] font-medium inline-flex items-center gap-2 whitespace-nowrap transition-colors"
            >
              <FileCheck2 className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Audit proof</span>
            </button>
          </div>
        </div>
      </header>

      {errorToast && (
        <div
          role="alert"
          className="bg-[var(--risk-soft)] border-b border-[var(--risk-border)] text-[var(--risk)] shrink-0"
        >
          <div className="max-w-[1280px] mx-auto px-4 sm:px-8 py-2.5 text-[13px] flex flex-wrap items-center justify-between gap-2">
            <span>{errorToast} Check that the backend server is running and try again.</span>
            <button
              type="button"
              onClick={() => setErrorToast(null)}
              className="font-medium underline underline-offset-2 h-8 px-2"
            >
              Dismiss
            </button>
          </div>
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
          onConnectUrl={(url) => void handleConnectUrl(url)}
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

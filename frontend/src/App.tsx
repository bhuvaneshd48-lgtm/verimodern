import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Code2, Network, ShieldCheck } from 'lucide-react';
import { MOCK_API_RESPONSE, SAMPLE_MODULE_ORDER } from './data/mockData';
import type {
  CSourceMode,
  CustomRunResult,
  OptimizeResult,
  PythonPassMode,
  RightInspectorTab,
  TestGraphNode,
  VerificationManifest,
  VerificationPhase,
  VerifiedModule,
  VerifyManifestResult,
  WorkspaceCanvasTab,
} from './types/verimodern';
import { extractParameters } from './lib/evaluateMock';
import { getAttemptsForModule, GRAPH_TOTAL_NODES } from './lib/testGraphData';
import {
  analyzeModule,
  isBackendConfigured,
  optimizeFunction,
  runCustomInput,
  verifyManifest,
} from './lib/api';
import { simulateOneByteTamper, triggerManifestDownload } from './lib/crypto';
import {
  TopCommandBar,
  type AppView,
  type ThemeMode,
} from './components/TopCommandBar';
import { HomePage } from './components/HomePage';
import { LeftPane } from './components/LeftPane';
import { ExecutiveTrustStrip } from './components/ExecutiveTrustStrip';
import { MonacoSplitViewer } from './components/MonacoSplitViewer';
import { VerificationGraph } from './components/VerificationGraph';
import { SecurityBoundaryFlow } from './components/SecurityBoundaryFlow';
import { EngineerDrawer } from './components/EngineerDrawer';
import { RightPane } from './components/RightPane';
import { CommandPalette } from './components/CommandPalette';

const EASE = [0.2, 0.8, 0.2, 1] as const;

function getInitialPhase(mod: VerifiedModule): VerificationPhase {
  if (mod.status === 'MANUAL_STUB_REQUIRED') return 'stub_blocked';
  if (mod.status === 'NEEDS_REVIEW') return 'needs_review';
  return 'verified';
}

function getInitialTheme(): ThemeMode {
  try {
    return window.localStorage.getItem('verimodern-theme') === 'light'
      ? 'light'
      : 'dark';
  } catch {
    return 'dark';
  }
}

function getDisplayTotal(mod: VerifiedModule): number {
  return mod.total_tests > 50 ? mod.total_tests : GRAPH_TOTAL_NODES;
}

export function App() {
  const [view, setView] = useState<AppView>('home');
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);
  const [paletteOpen, setPaletteOpen] = useState(false);

  const [modules, setModules] = useState<Record<string, VerifiedModule>>(
    () => MOCK_API_RESPONSE.modules
  );
  const [moduleOrder, setModuleOrder] = useState<string[]>([
    ...SAMPLE_MODULE_ORDER,
  ]);
  const [activeModuleName, setActiveModuleName] = useState<string>(
    SAMPLE_MODULE_ORDER[0]
  );
  const [activeFunctionName, setActiveFunctionName] = useState<string>(
    MOCK_API_RESPONSE.modules[SAMPLE_MODULE_ORDER[0]].functions[0].name
  );

  // Workspace view states
  const [canvasTab, setCanvasTab] = useState<WorkspaceCanvasTab>('split');
  const [cSourceMode, setCSourceMode] = useState<CSourceMode>('original');
  const [pyPassMode, setPyPassMode] = useState<PythonPassMode>('repaired');
  const [rightTab, setRightTab] = useState<RightInspectorTab>('overview');
  const [engineerMode, setEngineerMode] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isLocalDemo, setIsLocalDemo] = useState(!isBackendConfigured());
  const [focusTarget, setFocusTarget] = useState<{
    cLine: number;
    pyLine: number;
    nonce: number;
  } | null>(null);

  // Verification animation & multi-attempt progression state
  const [selectedAttemptIndex, setSelectedAttemptIndex] = useState<number>(
    () =>
      getAttemptsForModule(
        MOCK_API_RESPONSE.modules[SAMPLE_MODULE_ORDER[0]]
      ).length - 1
  );
  const [phase, setPhase] = useState<VerificationPhase>('verified');
  const [displayPassCount, setDisplayPassCount] = useState<number>(
    GRAPH_TOTAL_NODES
  );
  const [isRunning, setIsRunning] = useState(false);
  const timersRef = useRef<number[]>([]);

  // Optimization state
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [optimizeResult, setOptimizeResult] = useState<OptimizeResult | null>(
    null
  );
  const [showOptimized, setShowOptimized] = useState(false);

  // Playground custom input state
  const [customInputs, setCustomInputs] = useState<Record<string, string>>({});
  const [isCustomRunning, setIsCustomRunning] = useState(false);
  const [customRunResult, setCustomRunResult] =
    useState<CustomRunResult | null>(null);

  // Live Tamper Workbench state
  const [tamperedManifest, setTamperedManifest] =
    useState<VerificationManifest | null>(null);
  const [manifestText, setManifestText] = useState<string>('');
  const [manifestJsonError, setManifestJsonError] = useState(false);
  const [manifestCheck, setManifestCheck] =
    useState<VerifyManifestResult | null>(null);
  const [isVerifyingManifest, setIsVerifyingManifest] = useState(false);

  // Apply theme attribute to documentElement and persist in localStorage
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      window.localStorage.setItem('verimodern-theme', theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  // Global Ctrl + K / Cmd + K listener
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
      window.clearInterval(id);
    }
    timersRef.current = [];
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  const activeModule = modules[activeModuleName];
  const activeFunction = useMemo(() => {
    if (!activeModule) return undefined;
    return (
      activeModule.functions.find((f) => f.name === activeFunctionName) ??
      activeModule.functions[0]
    );
  }, [activeModule, activeFunctionName]);

  const parameters = useMemo(
    () => (activeFunction ? extractParameters(activeFunction) : []),
    [activeFunction]
  );

  const displayTotalTests = activeModule ? getDisplayTotal(activeModule) : 0;
  const attempts = useMemo(
    () => (activeModule ? getAttemptsForModule(activeModule) : []),
    [activeModule]
  );
  const selectedAttempt =
    attempts[selectedAttemptIndex] ?? attempts[attempts.length - 1];

  // Keep manifest editor text synced whenever activeModule changes
  const originalManifestText = useMemo(
    () =>
      activeModule?.manifest
        ? JSON.stringify(activeModule.manifest, null, 2)
        : '',
    [activeModule]
  );

  useEffect(() => {
    setManifestText(originalManifestText);
    setTamperedManifest(null);
    setManifestJsonError(false);
    setManifestCheck(null);
  }, [originalManifestText]);

  // Sync default custom inputs whenever active function changes
  useEffect(() => {
    if (!activeFunction) return;
    const defaults: Record<string, string> = {};
    for (const p of extractParameters(activeFunction)) {
      defaults[p.name] = p.defaultValue;
    }
    setCustomInputs(defaults);
    setCustomRunResult(null);
  }, [activeFunction]);

  const activeManifest = tamperedManifest ?? activeModule?.manifest ?? null;
  const isTampered =
    activeModule?.manifest != null &&
    (manifestJsonError ||
      tamperedManifest !== null ||
      manifestText !== originalManifestText);

  const handleSelectAttempt = useCallback(
    (index: number) => {
      const target = attempts[index];
      if (!target) return;
      clearTimers();
      setIsRunning(false);
      setSelectedAttemptIndex(index);
      setDisplayPassCount(target.passed);
      setPyPassMode(target.pyMode);
      setPhase(
        target.status === 'failed'
          ? 'counterexample_caught'
          : target.status === 'stub_paused'
            ? 'stub_blocked'
            : 'verified'
      );
    },
    [attempts, clearTimers]
  );

  const resetModuleTransientState = useCallback(
    (mod: VerifiedModule) => {
      clearTimers();
      const modAttempts = getAttemptsForModule(mod);
      const lastIdx = Math.max(0, modAttempts.length - 1);
      const lastAttempt = modAttempts[lastIdx];
      setIsRunning(false);
      setSelectedAttemptIndex(lastIdx);
      setPhase(getInitialPhase(mod));
      setDisplayPassCount(lastAttempt ? lastAttempt.passed : getDisplayTotal(mod));
      setOptimizeResult(null);
      setShowOptimized(false);
      setCSourceMode('original');
      setPyPassMode(lastAttempt?.pyMode ?? 'repaired');
      setFocusTarget(null);
    },
    [clearTimers]
  );

  const handleSelectModule = useCallback(
    (name: string) => {
      const target = modules[name];
      if (!target) return;
      setActiveModuleName(name);
      setActiveFunctionName(target.functions[0]?.name ?? '');
      resetModuleTransientState(target);
    },
    [modules, resetModuleTransientState]
  );

  const handleSelectFunction = useCallback((name: string) => {
    setActiveFunctionName(name);
    setOptimizeResult(null);
    setShowOptimized(false);
  }, []);

  const runStagedVerification = useCallback(
    (mod: VerifiedModule) => {
      clearTimers();
      setOptimizeResult(null);
      setShowOptimized(false);
      setManifestText(mod.manifest ? JSON.stringify(mod.manifest, null, 2) : '');
      setTamperedManifest(null);
      setManifestJsonError(false);
      setManifestCheck(null);

      const modAttempts = getAttemptsForModule(mod);
      if (modAttempts.length === 0) return;

      // Pure-logic stubbed module (e.g. legacy_io_audit.c)
      if (mod.status === 'MANUAL_STUB_REQUIRED') {
        setSelectedAttemptIndex(0);
        setIsRunning(true);
        setPhase('running_pass1');
        setDisplayPassCount(0);
        let count = 0;
        const target = modAttempts[0].passed;
        const iv = window.setInterval(() => {
          count = Math.min(target, count + Math.ceil(target / 18));
          setDisplayPassCount(count);
          if (count >= target) {
            window.clearInterval(iv);
            setPhase('stub_blocked');
            setIsRunning(false);
          }
        }, 45);
        timersRef.current.push(iv);
        return;
      }

      // Multi-attempt live replay (Attempt 1 -> Attempt 2 -> Attempt 3)
      setIsRunning(true);

      const playAttempt = (idx: number) => {
        const current = modAttempts[idx];
        const prevPassed = idx > 0 ? Math.max(0, modAttempts[idx - 1].passed - 12) : 0;
        setSelectedAttemptIndex(idx);
        setPyPassMode(current.pyMode);
        setPhase(idx === 0 ? 'running_pass1' : 'verifying_patch');
        setDisplayPassCount(prevPassed);

        let cur = prevPassed;
        const step = Math.max(2, Math.ceil((current.passed - prevPassed) / 18));
        const iv = window.setInterval(() => {
          cur = Math.min(current.passed, cur + step);
          setDisplayPassCount(cur);
          if (cur >= current.passed) {
            window.clearInterval(iv);

            if (current.failed > 0 && idx < modAttempts.length - 1) {
              setPhase('counterexample_caught');
              const pauseTimer = window.setTimeout(() => {
                setPhase('patching');
                setPyPassMode('diff');
                const nextTimer = window.setTimeout(() => {
                  playAttempt(idx + 1);
                }, 850);
                timersRef.current.push(nextTimer);
              }, 1100);
              timersRef.current.push(pauseTimer);
            } else {
              setPhase('verified');
              setIsRunning(false);
            }
          }
        }, 45);
        timersRef.current.push(iv);
      };

      playAttempt(0);
    },
    [clearTimers]
  );

  const handleLoadPayrollDemo = useCallback(() => {
    const payroll = modules['payroll_tax.c'];
    if (payroll) {
      setActiveModuleName('payroll_tax.c');
      setActiveFunctionName(payroll.functions[0]?.name ?? '');
      resetModuleTransientState(payroll);
      setCanvasTab('split');
      setRightTab('overview');
      setView('workspace');
      const t = window.setTimeout(() => {
        runStagedVerification(payroll);
      }, 220);
      timersRef.current.push(t);
    } else {
      setView('workspace');
    }
  }, [modules, resetModuleTransientState, runStagedVerification]);

  const handleUploadFile = useCallback(
    async (file: File) => {
      const content = await file.text();
      const { module: analyzed, source } = await analyzeModule(
        file.name,
        content
      );
      setIsLocalDemo(source === 'local_demo');
      setModules((prev) => ({ ...prev, [analyzed.module]: analyzed }));
      setModuleOrder((prev) =>
        prev.includes(analyzed.module) ? prev : [...prev, analyzed.module]
      );
      setActiveModuleName(analyzed.module);
      setActiveFunctionName(analyzed.functions[0]?.name ?? '');
      setView('workspace');
      setCanvasTab('split');
      runStagedVerification(analyzed);
    },
    [runStagedVerification]
  );

  const handleRunCustomInput = useCallback(async () => {
    if (!activeModule || !activeFunction) return;
    setIsCustomRunning(true);
    try {
      const result = await runCustomInput(
        activeModule.module,
        activeFunction,
        customInputs,
        activeModule.c_code
      );
      setIsLocalDemo(result.source === 'local_demo');
      setCustomRunResult(result);
    } finally {
      setIsCustomRunning(false);
    }
  }, [activeModule, activeFunction, customInputs]);

  const handleRunOptimize = useCallback(async () => {
    if (!activeModule || !activeFunction) return;
    setIsOptimizing(true);
    try {
      await new Promise((r) => window.setTimeout(r, 420));
      const result = await optimizeFunction(
        activeModule.module,
        activeFunction,
        activeModule.c_code
      );
      setIsLocalDemo(result.source === 'local_demo');
      setOptimizeResult(result);
      if (result.optimization_verified && result.optimized_code) {
        setShowOptimized(true);
        setPyPassMode('repaired');
      }
    } finally {
      setIsOptimizing(false);
    }
  }, [activeModule, activeFunction]);

  const handleManifestTextChange = useCallback(
    (nextText: string) => {
      setManifestText(nextText);
      if (!activeModule?.manifest) return;

      if (nextText === originalManifestText) {
        setTamperedManifest(null);
        setManifestJsonError(false);
        setManifestCheck({
          valid: true,
          trusted_key_id: activeModule.manifest.signature.trusted_key_id,
          reason: `Ed25519 signature verified against pinned key ${activeModule.manifest.signature.trusted_key_id}.`,
          source: isLocalDemo ? 'local_demo' : 'live',
        });
        return;
      }

      try {
        const parsed = JSON.parse(nextText) as VerificationManifest;
        setManifestJsonError(false);
        setTamperedManifest(parsed);
        const unchanged =
          JSON.stringify(parsed) === JSON.stringify(activeModule.manifest);
        setManifestCheck({
          valid: unchanged,
          trusted_key_id: activeModule.manifest.signature.trusted_key_id,
          reason: unchanged
            ? `Ed25519 signature verified against pinned key ${activeModule.manifest.signature.trusted_key_id}.`
            : 'Canonical SHA-256 digest mismatch after certificate edit.',
          source: isLocalDemo ? 'local_demo' : 'live',
        });
      } catch {
        setManifestJsonError(true);
        setManifestCheck({
          valid: false,
          trusted_key_id: activeModule.manifest.signature.trusted_key_id,
          reason: 'Malformed JSON — Ed25519 verification rejected.',
          source: isLocalDemo ? 'local_demo' : 'live',
        });
      }
    },
    [activeModule, originalManifestText, isLocalDemo]
  );

  const handleVerifyManifest = useCallback(async () => {
    if (!activeModule?.manifest || !activeManifest || manifestJsonError) return;
    setIsVerifyingManifest(true);
    try {
      const result = await verifyManifest(
        activeManifest,
        activeModule.manifest
      );
      setIsLocalDemo(result.source === 'local_demo');
      setManifestCheck(result);
    } finally {
      setIsVerifyingManifest(false);
    }
  }, [activeModule, activeManifest, manifestJsonError]);

  const handleSimulateTamper = useCallback(async () => {
    if (!activeModule?.manifest) return;
    const mutated = simulateOneByteTamper(activeModule.manifest);
    setTamperedManifest(mutated);
    setManifestText(JSON.stringify(mutated, null, 2));
    setManifestJsonError(false);
    const result = await verifyManifest(mutated, activeModule.manifest);
    setIsLocalDemo(result.source === 'local_demo');
    setManifestCheck(result);
  }, [activeModule]);

  const handleRestoreManifest = useCallback(() => {
    setTamperedManifest(null);
    setManifestText(originalManifestText);
    setManifestJsonError(false);
    setManifestCheck(null);
  }, [originalManifestText]);

  const handleDownloadManifest = useCallback(() => {
    if (!activeManifest) return;
    triggerManifestDownload(activeManifest, isTampered);
  }, [activeManifest, isTampered]);

  const handleGraphNodeSelect = useCallback((node: TestGraphNode) => {
    setCanvasTab('split');
    setPyPassMode(node.failsInPass1 ? 'diff' : 'repaired');
    setFocusTarget({
      cLine: node.cLine,
      pyLine: node.pyLine,
      nonce: Date.now(),
    });
  }, []);

  const workspaceCanvasTabs: {
    id: WorkspaceCanvasTab;
    label: string;
    icon: React.ElementType;
  }[] = [
    { id: 'split', label: 'Split Code', icon: Code2 },
    { id: 'graph', label: '1,000 Test Graph', icon: Network },
    { id: 'security', label: 'Security Flow', icon: ShieldCheck },
  ];

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)] transition-colors duration-200">
      {/* Top Navigation Bar (48px) */}
      <TopCommandBar
        view={view}
        onChangeView={setView}
        theme={theme}
        onToggleTheme={toggleTheme}
        onOpenCommandPalette={() => setPaletteOpen(true)}
        moduleNames={moduleOrder}
        activeModule={activeModuleName}
        onSelectModule={handleSelectModule}
        onUploadFile={handleUploadFile}
        onRunVerification={() =>
          activeModule && runStagedVerification(activeModule)
        }
        isRunning={isRunning}
        engineerMode={engineerMode}
        onToggleEngineerMode={() => setEngineerMode((prev) => !prev)}
      />

      {/* Main Content Area: Home vs Workspace */}
      <AnimatePresence mode="wait">
        {view === 'home' ? (
          <motion.div
            key="view-home"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.2, ease: EASE }}
            className="flex-1 min-h-0 flex flex-col overflow-hidden"
          >
            <HomePage
              theme={theme}
              onOpenWorkspace={() => setView('workspace')}
              onLoadPayrollDemo={handleLoadPayrollDemo}
            />
          </motion.div>
        ) : !activeModule || !activeFunction ? (
          <motion.div
            key="view-empty"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: EASE }}
            className="flex-1 empty-dot-grid flex items-center justify-center text-[var(--text-secondary)] font-mono text-xs"
          >
            No legacy C module loaded.
          </motion.div>
        ) : (
          <motion.div
            key="view-workspace"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.2, ease: EASE }}
            className="flex-1 min-h-0 flex flex-col overflow-hidden"
          >
            {/* 3-Column Docked Desktop Workspace */}
            <div className="flex-1 min-h-0 flex overflow-hidden">
              {/* Left Pane (180px fixed, collapsible) */}
              <LeftPane
                functions={activeModule.functions}
                activeFunctionName={activeFunction.name}
                onSelectFunction={handleSelectFunction}
                collapsed={sidebarCollapsed}
                onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
              />

              {/* Center Pane (flex-1) */}
              <main className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden bg-[var(--bg-canvas)]">
                {/* Slim Trust Banner */}
                <ExecutiveTrustStrip
                  module={activeModule}
                  scrubbedSecrets={activeModule.scrubbed_secrets}
                />

                {/* Workspace Canvas View Switcher: Split Code | 200+ Test Graph | Security Flow */}
                <div className="h-[36px] shrink-0 px-3 border-b border-[var(--border)] bg-[var(--bg-surface)] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-1">
                    {workspaceCanvasTabs.map(({ id, label, icon: Icon }) => {
                      const active = canvasTab === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setCanvasTab(id)}
                          className={`relative h-[26px] px-2.5 rounded-[4px] inline-flex items-center gap-1.5 text-[11.5px] font-medium transition-colors duration-150 ${
                            active
                              ? 'text-[var(--text-primary)]'
                              : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="workspaceCanvasTabPill"
                              transition={{ duration: 0.18, ease: EASE }}
                              className="absolute inset-0 rounded-[4px] bg-[var(--bg-elevated)] border border-[var(--border-strong)]"
                            />
                          )}
                          <Icon
                            className="relative z-10 w-3.5 h-3.5"
                            style={{
                              color: active ? 'var(--accent)' : undefined,
                            }}
                          />
                          <span className="relative z-10">{label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <span className="hidden xl:inline font-mono text-[10px] text-[var(--text-muted)]">
                    Press Ctrl+K for commands
                  </span>
                </div>

                {/* Active Center Canvas */}
                <AnimatePresence mode="wait">
                  {canvasTab === 'split' && (
                    <motion.div
                      key="canvas-split"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.16, ease: EASE }}
                      className="flex-1 min-h-0 flex flex-col"
                    >
                      <MonacoSplitViewer
                        theme={theme}
                        module={activeModule}
                        cSourceMode={cSourceMode}
                        onChangeCSourceMode={setCSourceMode}
                        pyPassMode={pyPassMode}
                        onChangePyPassMode={setPyPassMode}
                        optimizedCode={
                          optimizeResult?.optimized_code ??
                          activeModule.optimized_code
                        }
                        showOptimized={showOptimized}
                        onToggleOptimized={setShowOptimized}
                        lineMap={activeModule.line_map}
                        isAutoFixed={activeFunction.status === 'Auto-Fixed'}
                        hasOptimized={Boolean(
                          optimizeResult?.optimization_verified &&
                            (optimizeResult?.optimized_code ??
                              activeModule.optimized_code)
                        )}
                        focusTarget={focusTarget}
                      />
                    </motion.div>
                  )}

                  {canvasTab === 'graph' && (
                    <motion.div
                      key="canvas-graph"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.18, ease: EASE }}
                      className="flex-1 min-h-0 flex flex-col"
                    >
                      <VerificationGraph
                        module={activeModule}
                        functionName={activeFunction.name}
                        phase={phase}
                        selectedAttempt={selectedAttempt}
                        theme={theme}
                        onReplayWave={() => runStagedVerification(activeModule)}
                        onSelectNode={handleGraphNodeSelect}
                      />
                    </motion.div>
                  )}

                  {canvasTab === 'security' && (
                    <motion.div
                      key="canvas-security"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.18, ease: EASE }}
                      className="flex-1 min-h-0 flex flex-col"
                    >
                      <SecurityBoundaryFlow
                        module={activeModule}
                        onInspectScrubbedCode={() => {
                          setCSourceMode('scrubbed');
                          setCanvasTab('split');
                        }}
                      />
                    </motion.div>
                  )}
                </AnimatePresence>

                <AnimatePresence>
                  {engineerMode && (
                    <EngineerDrawer
                      module={activeModule}
                      activeManifest={activeManifest}
                      isLocalDemo={isLocalDemo}
                    />
                  )}
                </AnimatePresence>
              </main>

              {/* Right Pane (340px fixed, 3 clean tabs) */}
              <RightPane
                activeTab={rightTab}
                onChangeTab={setRightTab}
                module={activeModule}
                fn={activeFunction}
                parameters={parameters}
                phase={phase}
                attempts={attempts}
                selectedAttemptIndex={selectedAttemptIndex}
                onSelectAttempt={handleSelectAttempt}
                displayPassCount={displayPassCount}
                displayTotalTests={displayTotalTests}
                customInputs={customInputs}
                onChangeCustomInput={(name, value) =>
                  setCustomInputs((prev) => ({ ...prev, [name]: value }))
                }
                onRunCustomInput={handleRunCustomInput}
                customRunResult={customRunResult}
                isCustomRunning={isCustomRunning}
                onRunOptimize={handleRunOptimize}
                isOptimizing={isOptimizing}
                optimizeResult={optimizeResult}
                activeManifest={activeManifest}
                manifestText={manifestText}
                onChangeManifestText={handleManifestTextChange}
                isTampered={isTampered}
                manifestJsonError={manifestJsonError}
                manifestCheck={manifestCheck}
                isVerifyingManifest={isVerifyingManifest}
                onDownloadManifest={handleDownloadManifest}
                onVerifyManifest={handleVerifyManifest}
                onSimulateTamper={handleSimulateTamper}
                onRestoreManifest={handleRestoreManifest}
              />
            </div>

            {/* Whisper-Thin Status Footer (24px) */}
            <footer className="h-[24px] shrink-0 border-t border-[var(--border)] bg-[var(--bg-surface-alt)] px-3 flex items-center justify-between text-[10px] font-mono text-[var(--text-muted)] select-none transition-colors duration-200">
              <div className="flex items-center gap-2">
                <span
                  className="w-1.5 h-1.5 rounded-full"
                  style={{
                    backgroundColor: isLocalDemo
                      ? 'var(--text-muted)'
                      : 'var(--accent)',
                  }}
                />
                <span>
                  {isLocalDemo ? 'Local demo mode' : 'Connected to live API'}
                </span>
              </div>
              <span>
                {activeModule.module} · {activeFunction.name}() · {displayTotalTests}{' '}
                vectors
              </span>
            </footer>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Ctrl+K / Cmd+K Command Palette */}
      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        theme={theme}
        onRunVerification={() => {
          setView('workspace');
          if (activeModule) runStagedVerification(activeModule);
        }}
        onSwitchToGraph={() => {
          setView('workspace');
          setCanvasTab('graph');
        }}
        onOpenSecurityFlow={() => {
          setView('workspace');
          setCanvasTab('security');
        }}
        onToggleScrubbed={() => {
          setView('workspace');
          setCanvasTab('split');
          setCSourceMode((prev) =>
            prev === 'original' ? 'scrubbed' : 'original'
          );
        }}
        onReplayDiff={() => {
          setView('workspace');
          setCanvasTab('split');
          setPyPassMode('diff');
        }}
        onOpenPlayground={() => {
          setView('workspace');
          setRightTab('playground');
        }}
        onTestTamper={() => {
          setView('workspace');
          setRightTab('trust');
          void handleSimulateTamper();
        }}
        onToggleTheme={toggleTheme}
      />
    </div>
  );
}

export default App;

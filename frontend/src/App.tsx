import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { MOCK_API_RESPONSE, SAMPLE_MODULE_ORDER } from './data/mockData';
import type {
  CustomRunResult,
  OptimizeResult,
  VerificationManifest,
  VerificationPhase,
  VerifiedModule,
  VerifyManifestResult,
} from './types/verimodern';
import { extractParameters } from './lib/evaluateMock';
import {
  analyzeModule,
  getGeminiEnabledLocal,
  importFromGitHub,
  isBackendConfigured,
  optimizeFunction,
  runCustomInput,
  syncGeminiToggle,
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
import { EngineerDrawer } from './components/EngineerDrawer';
import { RightPane } from './components/RightPane';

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

export function App() {
  const [view, setView] = useState<AppView>('home');
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);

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
  const [engineerMode, setEngineerMode] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isLocalDemo, setIsLocalDemo] = useState(!isBackendConfigured());

  // Verification animation state
  const [phase, setPhase] = useState<VerificationPhase>('verified');
  const [displayPassCount, setDisplayPassCount] = useState<number>(50);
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

  // Manifest & tamper state
  const [tamperedManifest, setTamperedManifest] =
    useState<VerificationManifest | null>(null);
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

  // Sync default custom inputs whenever the active function changes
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
  const isTampered = tamperedManifest !== null;

  const resetModuleTransientState = useCallback(
    (mod: VerifiedModule) => {
      clearTimers();
      setIsRunning(false);
      setPhase(getInitialPhase(mod));
      setDisplayPassCount(mod.pass_count);
      setOptimizeResult(null);
      setShowOptimized(false);
      setTamperedManifest(null);
      setManifestCheck(null);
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
      setTamperedManifest(null);
      setManifestCheck(null);

      if (mod.status === 'MANUAL_STUB_REQUIRED') {
        setIsRunning(false);
        setPhase('stub_blocked');
        setDisplayPassCount(0);
        return;
      }

      setIsRunning(true);
      setPhase('running_pass1');
      setDisplayPassCount(0);

      const hasCounterexample = Boolean(mod.counterexample);
      const total = mod.total_tests || 50;

      if (!hasCounterexample) {
        let count = 0;
        const iv = window.setInterval(() => {
          count = Math.min(total, count + 5);
          setDisplayPassCount(count);
          if (count >= total) {
            window.clearInterval(iv);
            setPhase('verified');
            setIsRunning(false);
          }
        }, 45);
        timersRef.current.push(iv);
        return;
      }

      // Stage 1: tick up to failing test #27
      let count = 0;
      const failAt = Math.min(27, total);
      const iv1 = window.setInterval(() => {
        count = Math.min(failAt, count + 3);
        setDisplayPassCount(count);
        if (count >= failAt) {
          window.clearInterval(iv1);
          setPhase('counterexample_caught');

          const tPatch = window.setTimeout(() => {
            setPhase('patching');

            const tVerify = window.setTimeout(() => {
              setPhase('verifying_patch');
              let repairedCount = 0;
              const iv2 = window.setInterval(() => {
                repairedCount = Math.min(total, repairedCount + 4);
                setDisplayPassCount(repairedCount);
                if (repairedCount >= total) {
                  window.clearInterval(iv2);
                  setPhase('verified');
                  setIsRunning(false);
                }
              }, 35);
              timersRef.current.push(iv2);
            }, 900);
            timersRef.current.push(tVerify);
          }, 1150);
          timersRef.current.push(tPatch);
        }
      }, 45);
      timersRef.current.push(iv1);
    },
    [clearTimers]
  );

  const handleLoadPayrollDemo = useCallback(() => {
    const payroll = modules['payroll_tax.c'];
    if (payroll) {
      setActiveModuleName('payroll_tax.c');
      setActiveFunctionName(payroll.functions[0]?.name ?? '');
      resetModuleTransientState(payroll);
      setView('workspace');
      // Subtle brief handoff so view switch settles before staged animation plays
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
        customInputs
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
        activeFunction
      );
      setIsLocalDemo(result.source === 'local_demo');
      setOptimizeResult(result);
      if (result.optimization_verified && result.optimized_code) {
        setShowOptimized(true);
      }
    } finally {
      setIsOptimizing(false);
    }
  }, [activeModule, activeFunction]);

  const handleVerifyManifest = useCallback(async () => {
    if (!activeModule?.manifest || !activeManifest) return;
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
  }, [activeModule, activeManifest]);

  const handleSimulateTamper = useCallback(async () => {
    if (!activeModule?.manifest) return;
    const mutated = simulateOneByteTamper(activeModule.manifest);
    setTamperedManifest(mutated);
    const result = await verifyManifest(mutated, activeModule.manifest);
    setIsLocalDemo(result.source === 'local_demo');
    setManifestCheck(result);
  }, [activeModule]);

  const handleRestoreManifest = useCallback(() => {
    setTamperedManifest(null);
    setManifestCheck(null);
  }, []);

  const [geminiEnabled, setGeminiEnabled] = useState<boolean>(() =>
    getGeminiEnabledLocal()
  );

  const handleToggleGemini = useCallback(() => {
    setGeminiEnabled((prev) => {
      const next = !prev;
      void syncGeminiToggle(next);
      return next;
    });
  }, []);

  const handleImportGitHub = useCallback(
    async (url: string) => {
      const imported = await importFromGitHub(url);
      const { module } = await analyzeModule(imported.filename, imported.raw_c);
      setModules((prev) => ({
        ...prev,
        [module.module]: module,
      }));
      setModuleOrder((prev) =>
        prev.includes(module.module) ? prev : [...prev, module.module]
      );
      setActiveModuleName(module.module);
      setActiveFunctionName(module.functions[0]?.name ?? '');
      setView('workspace');
      runStagedVerification(module);
    },
    [runStagedVerification]
  );

  const handleDownloadManifest = useCallback(() => {
    if (!activeManifest) return;
    triggerManifestDownload(activeManifest, isTampered);
  }, [activeManifest, isTampered]);

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)] transition-colors duration-200">
      {/* Top Navigation Bar (48px) */}
      <TopCommandBar
        view={view}
        onChangeView={setView}
        theme={theme}
        onToggleTheme={toggleTheme}
        moduleNames={moduleOrder}
        activeModule={activeModuleName}
        onSelectModule={handleSelectModule}
        onUploadFile={handleUploadFile}
        onImportGitHub={handleImportGitHub}
        onRunVerification={() =>
          activeModule && runStagedVerification(activeModule)
        }
        isRunning={isRunning}
        engineerMode={engineerMode}
        onToggleEngineerMode={() => setEngineerMode((prev) => !prev)}
        geminiEnabled={geminiEnabled}
        onToggleGemini={handleToggleGemini}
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
                <ExecutiveTrustStrip
                  module={activeModule}
                  scrubbedSecrets={activeModule.scrubbed_secrets}
                />

                <MonacoSplitViewer
                  theme={theme}
                  cCode={activeModule.c_code}
                  pythonCode={activeModule.python_code}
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
                />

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
                module={activeModule}
                fn={activeFunction}
                parameters={parameters}
                phase={phase}
                displayPassCount={displayPassCount}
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
                isTampered={isTampered}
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
                {activeModule.module} · {activeFunction.name}()
              </span>
            </footer>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default App;

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Editor, { DiffEditor, type OnMount } from '@monaco-editor/react';
import type * as Monaco from 'monaco-editor';
import { Lock, Link2, Sparkles, GitCompare } from 'lucide-react';
import type {
  CSourceMode,
  LineMapEntry,
  PythonPassMode,
  VerifiedModule,
} from '../types/verimodern';
import type { ThemeMode } from './TopCommandBar';
import {
  getDiffExplanation,
  getGcovLineAnnotations,
  getLocalOriginalCCode,
  getPass1BuggyPython,
  getScrubbedCCode,
} from '../lib/testGraphData';

interface MonacoSplitViewerProps {
  theme: ThemeMode;
  module: VerifiedModule;
  cSourceMode: CSourceMode;
  onChangeCSourceMode: (mode: CSourceMode) => void;
  pyPassMode: PythonPassMode;
  onChangePyPassMode: (mode: PythonPassMode) => void;
  optimizedCode: string | null;
  showOptimized: boolean;
  onToggleOptimized: (next: boolean) => void;
  lineMap: LineMapEntry[];
  isAutoFixed: boolean;
  hasOptimized: boolean;
  focusTarget: { cLine: number; pyLine: number; nonce: number } | null;
}

const DARK_THEME = 'verimodern-dark';
const LIGHT_THEME = 'verimodern-light';

function defineThemes(monaco: typeof Monaco): void {
  monaco.editor.defineTheme(DARK_THEME, {
    base: 'vs-dark',
    inherit: true,
    rules: [
      { token: 'comment', foreground: '6B7280', fontStyle: 'italic' },
      { token: 'keyword', foreground: 'F4F4F5', fontStyle: 'bold' },
      { token: 'number', foreground: 'F59E0B' },
      { token: 'string', foreground: '10B981' },
      { token: 'type', foreground: '93C5FD' },
      { token: 'identifier', foreground: 'D4D4D8' },
    ],
    colors: {
      'editor.background': '#09090B',
      'editor.foreground': '#F4F4F5',
      'editorLineNumber.foreground': '#52525B',
      'editorLineNumber.activeForeground': '#A1A1AA',
      'editorGutter.background': '#09090B',
      'editor.lineHighlightBackground': '#111114',
      'editor.selectionBackground': '#27272A',
      'editor.inactiveSelectionBackground': '#18181B',
      'editorCursor.foreground': '#10B981',
      'editorIndentGuide.background1': '#18181B',
      'diffEditor.insertedTextBackground': '#10B98122',
      'diffEditor.removedTextBackground': '#EF444424',
      'diffEditor.insertedLineBackground': '#10B98114',
      'diffEditor.removedLineBackground': '#EF444416',
      'scrollbarSlider.background': '#27272A88',
      'scrollbarSlider.hoverBackground': '#3F3F46',
    },
  });

  monaco.editor.defineTheme(LIGHT_THEME, {
    base: 'vs',
    inherit: true,
    rules: [
      { token: 'comment', foreground: '71717A', fontStyle: 'italic' },
      { token: 'keyword', foreground: '09090B', fontStyle: 'bold' },
      { token: 'number', foreground: 'B45309' },
      { token: 'string', foreground: '047857' },
      { token: 'type', foreground: '1D4ED8' },
      { token: 'identifier', foreground: '27272A' },
    ],
    colors: {
      'editor.background': '#FAFAFA',
      'editor.foreground': '#09090B',
      'editorLineNumber.foreground': '#A1A1AA',
      'editorLineNumber.activeForeground': '#52525B',
      'editorGutter.background': '#FAFAFA',
      'editor.lineHighlightBackground': '#F4F4F5',
      'editor.selectionBackground': '#E4E4E7',
      'editor.inactiveSelectionBackground': '#F4F4F5',
      'editorCursor.foreground': '#059669',
      'editorIndentGuide.background1': '#E4E4E7',
      'diffEditor.insertedTextBackground': '#10B98126',
      'diffEditor.removedTextBackground': '#EF444424',
      'diffEditor.insertedLineBackground': '#10B98114',
      'diffEditor.removedLineBackground': '#EF444414',
      'scrollbarSlider.background': '#D4D4D899',
      'scrollbarSlider.hoverBackground': '#A1A1AA',
    },
  });
}

const BASE_EDITOR_OPTIONS: Monaco.editor.IStandaloneEditorConstructionOptions = {
  readOnly: true,
  domReadOnly: true,
  minimap: { enabled: false },
  scrollBeyondLastLine: false,
  fontSize: 12.5,
  lineHeight: 20,
  fontFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
  fontLigatures: false,
  glyphMargin: false,
  folding: false,
  lineNumbersMinChars: 3,
  renderLineHighlight: 'none',
  overviewRulerBorder: false,
  overviewRulerLanes: 0,
  hideCursorInOverviewRuler: true,
  padding: { top: 10, bottom: 12 },
  automaticLayout: true,
  scrollbar: {
    verticalScrollbarSize: 6,
    horizontalScrollbarSize: 6,
    alwaysConsumeMouseWheel: false,
  },
};

export const MonacoSplitViewer: React.FC<MonacoSplitViewerProps> = ({
  theme,
  module,
  cSourceMode,
  onChangeCSourceMode,
  pyPassMode,
  onChangePyPassMode,
  optimizedCode,
  showOptimized,
  onToggleOptimized,
  lineMap,
  isAutoFixed,
  hasOptimized,
  focusTarget,
}) => {
  const cEditorRef = useRef<Monaco.editor.IStandaloneCodeEditor | null>(null);
  const pyEditorRef = useRef<Monaco.editor.IStandaloneCodeEditor | null>(null);
  const monacoRef = useRef<typeof Monaco | null>(null);

  const cMapDecorationsRef =
    useRef<Monaco.editor.IEditorDecorationsCollection | null>(null);
  const cGcovDecorationsRef =
    useRef<Monaco.editor.IEditorDecorationsCollection | null>(null);
  const cSecretDecorationsRef =
    useRef<Monaco.editor.IEditorDecorationsCollection | null>(null);
  const pyDecorationsRef =
    useRef<Monaco.editor.IEditorDecorationsCollection | null>(null);

  const lineMapRef = useRef<LineMapEntry[]>(lineMap);
  const isAutoFixedRef = useRef<boolean>(isAutoFixed);
  const [activeMapping, setActiveMapping] = useState<LineMapEntry | null>(null);

  lineMapRef.current = lineMap;
  isAutoFixedRef.current = isAutoFixed;

  const monacoTheme = theme === 'light' ? LIGHT_THEME : DARK_THEME;
  const hasSecrets = module.scrubbed_secrets.length > 0;
  const isStub = module.status === 'MANUAL_STUB_REQUIRED';

  const displayedC = useMemo(
    () =>
      cSourceMode === 'scrubbed'
        ? getScrubbedCCode(module)
        : getLocalOriginalCCode(module),
    [module, cSourceMode]
  );

  const pass1Python = useMemo(() => getPass1BuggyPython(module), [module]);
  const repairedPython =
    showOptimized && optimizedCode ? optimizedCode : module.python_code;
  const displayedPython =
    pyPassMode === 'pass1' ? pass1Python : repairedPython;
  const diffExplanation = useMemo(() => getDiffExplanation(module), [module]);
  const gcovLines = useMemo(() => getGcovLineAnnotations(module), [module]);

  // Apply live theme sync
  useEffect(() => {
    if (monacoRef.current) {
      monacoRef.current.editor.setTheme(monacoTheme);
    }
  }, [monacoTheme]);

  // Apply gcov coverage heatmap gutter decorations to left C editor
  const applyGcovDecorations = () => {
    const monaco = monacoRef.current;
    const cEditor = cEditorRef.current;
    if (!monaco || !cEditor) return;

    if (!cGcovDecorationsRef.current) {
      cGcovDecorationsRef.current = cEditor.createDecorationsCollection();
    }

    const decorations: Monaco.editor.IModelDeltaDecoration[] = gcovLines.map(
      (item) => ({
        range: new monaco.Range(item.line, 1, item.line, 1),
        options: {
          linesDecorationsClassName:
            item.kind === 'covered'
              ? 'vm-gcov-covered'
              : item.kind === 'stub'
                ? 'vm-gcov-stub'
                : 'vm-gcov-neutral',
          hoverMessage: { value: item.message },
        },
      })
    );
    cGcovDecorationsRef.current.set(decorations);
  };

  // Highlight scrubbed secret lines in amber when viewing What Gemini Saw
  const applySecretDecorations = () => {
    const monaco = monacoRef.current;
    const cEditor = cEditorRef.current;
    if (!monaco || !cEditor) return;

    if (!cSecretDecorationsRef.current) {
      cSecretDecorationsRef.current = cEditor.createDecorationsCollection();
    }

    if (cSourceMode === 'scrubbed' && module.scrubbed_secrets.length > 0) {
      cSecretDecorationsRef.current.set(
        module.scrubbed_secrets.map((s) => ({
          range: new monaco.Range(s.line, 1, s.line, 1),
          options: {
            isWholeLine: true,
            className: 'vm-secret-line-amber',
            hoverMessage: {
              value: `Redacted locally before calling Gemini: **${s.identifier}** → \`${s.placeholder}\``,
            },
          },
        }))
      );
    } else {
      cSecretDecorationsRef.current.clear();
    }
  };

  useEffect(() => {
    applyGcovDecorations();
    applySecretDecorations();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [displayedC, cSourceMode, gcovLines, module.scrubbed_secrets]);

  const applyHighlight = (entry: LineMapEntry | null) => {
    const monaco = monacoRef.current;
    const cEditor = cEditorRef.current;
    const pyEditor = pyEditorRef.current;
    if (!monaco || !cEditor) return;

    if (!cMapDecorationsRef.current) {
      cMapDecorationsRef.current = cEditor.createDecorationsCollection();
    }
    if (pyEditor && !pyDecorationsRef.current) {
      pyDecorationsRef.current = pyEditor.createDecorationsCollection();
    }

    if (!entry) {
      cMapDecorationsRef.current.clear();
      pyDecorationsRef.current?.clear();
      setActiveMapping(null);
      return;
    }

    const useAmber = isAutoFixedRef.current;
    cMapDecorationsRef.current.set([
      {
        range: new monaco.Range(entry.c_lines[0], 1, entry.c_lines[1], 1),
        options: {
          isWholeLine: true,
          className: useAmber
            ? 'vm-c-line-highlight-amber'
            : 'vm-c-line-highlight-emerald',
          linesDecorationsClassName: useAmber
            ? 'vm-c-gutter-highlight-amber'
            : 'vm-c-gutter-highlight-emerald',
        },
      },
    ]);

    if (pyEditor && pyDecorationsRef.current) {
      pyDecorationsRef.current.set([
        {
          range: new monaco.Range(entry.py_lines[0], 1, entry.py_lines[1], 1),
          options: {
            isWholeLine: true,
            className: 'vm-py-line-active',
            linesDecorationsClassName: 'vm-py-gutter-active',
          },
        },
      ]);
      pyEditor.revealLineInCenter(entry.py_lines[0]);
    }

    cEditor.revealLineInCenter(entry.c_lines[0]);
    setActiveMapping(entry);
  };

  useEffect(() => {
    applyHighlight(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [module.module, showOptimized, pyPassMode]);

  // Programmatic line jump from clicking a node in the 200+ Test Graph
  useEffect(() => {
    if (!focusTarget) return;
    const t = window.setTimeout(() => {
      applyHighlight({
        c_lines: [focusTarget.cLine, focusTarget.cLine],
        py_lines: [focusTarget.pyLine, focusTarget.pyLine],
      });
    }, 60);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusTarget?.nonce]);

  const handleCMount: OnMount = (editor, monaco) => {
    cEditorRef.current = editor;
    monacoRef.current = monaco;
    defineThemes(monaco);
    monaco.editor.setTheme(monacoTheme);
    applyGcovDecorations();
    applySecretDecorations();
  };

  const handlePyMount: OnMount = (editor, monaco) => {
    pyEditorRef.current = editor;
    monacoRef.current = monaco;
    defineThemes(monaco);
    monaco.editor.setTheme(monacoTheme);

    editor.onMouseDown((event) => {
      const clickedLine = event.target.position?.lineNumber;
      if (!clickedLine) return;
      const found = lineMapRef.current.find(
        (m) => clickedLine >= m.py_lines[0] && clickedLine <= m.py_lines[1]
      );
      applyHighlight(found ?? null);
    });
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-[var(--bg-canvas)] transition-colors duration-200">
      {/* Split Header Controls */}
      <div className="h-[38px] shrink-0 grid grid-cols-2 border-b border-[var(--border)] bg-[var(--bg-surface-alt)] transition-colors duration-200">
        {/* LEFT HEADER: Local C (Original) | What Gemini Saw (Scrubbed) */}
        <div className="px-3 flex items-center justify-between gap-2 border-r border-[var(--border)] min-w-0">
          <div className="flex items-center bg-[var(--bg-canvas)] border border-[var(--border)] rounded-[4px] p-0.5 shrink-0">
            <button
              type="button"
              onClick={() => onChangeCSourceMode('original')}
              className={`px-2 h-[22px] rounded-[3px] text-[10.5px] font-medium transition-colors duration-150 whitespace-nowrap ${
                cSourceMode === 'original'
                  ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              Local C (Original)
            </button>
            <button
              type="button"
              onClick={() => onChangeCSourceMode('scrubbed')}
              className={`px-2 h-[22px] rounded-[3px] text-[10.5px] font-medium inline-flex items-center gap-1 transition-colors duration-150 whitespace-nowrap ${
                cSourceMode === 'scrubbed'
                  ? 'bg-[var(--amber-soft)] text-[var(--amber)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Lock className="w-2.5 h-2.5" />
              <span>What Gemini Saw</span>
            </button>
          </div>

          <div className="hidden xl:flex items-center gap-2 text-[9.5px] font-mono text-[var(--text-muted)] shrink-0">
            <span className="inline-flex items-center gap-1">
              <span className="w-1.5 h-2.5 rounded-[1px] bg-[var(--accent)]" />
              gcov
            </span>
            {isStub && (
              <span className="inline-flex items-center gap-1 text-[var(--amber)]">
                <span className="w-1.5 h-2.5 rounded-[1px] bg-[var(--amber)]" />
                stub
              </span>
            )}
          </div>
        </div>

        {/* RIGHT HEADER: Pass@1 (Buggy) | Pass@2 (Repaired) | Diff View */}
        <div className="px-3 flex items-center justify-between gap-2 min-w-0">
          {!isStub ? (
            <div className="flex items-center bg-[var(--bg-canvas)] border border-[var(--border)] rounded-[4px] p-0.5 shrink-0">
              <button
                type="button"
                onClick={() => onChangePyPassMode('pass1')}
                className={`px-2 h-[22px] rounded-[3px] text-[10.5px] font-medium transition-colors duration-150 whitespace-nowrap ${
                  pyPassMode === 'pass1'
                    ? 'bg-[var(--crimson-soft)] text-[var(--crimson)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                Pass@1 (Buggy)
              </button>
              <button
                type="button"
                onClick={() => onChangePyPassMode('repaired')}
                className={`px-2 h-[22px] rounded-[3px] text-[10.5px] font-medium transition-colors duration-150 whitespace-nowrap ${
                  pyPassMode === 'repaired'
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                Pass@2 (Repaired)
              </button>
              <button
                type="button"
                onClick={() => onChangePyPassMode('diff')}
                className={`px-2 h-[22px] rounded-[3px] text-[10.5px] font-medium inline-flex items-center gap-1 transition-colors duration-150 whitespace-nowrap ${
                  pyPassMode === 'diff'
                    ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <GitCompare className="w-2.5 h-2.5" />
                <span>Diff View</span>
              </button>
            </div>
          ) : (
            <span className="text-[11px] font-medium text-[var(--amber)]">
              Manual Stub Placeholder
            </span>
          )}

          <div className="flex items-center gap-2 min-w-0">
            {hasOptimized && optimizedCode && pyPassMode === 'repaired' && (
              <button
                type="button"
                onClick={() => onToggleOptimized(!showOptimized)}
                className={`font-mono text-[9.5px] px-1.5 py-0.5 rounded-[3px] border inline-flex items-center gap-1 transition-colors ${
                  showOptimized
                    ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'border-[var(--border)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Sparkles className="w-2.5 h-2.5" />
                <span>{showOptimized ? 'Optimized' : 'Show Optimized'}</span>
              </button>
            )}
            {activeMapping && (
              <span className="hidden 2xl:inline-flex items-center gap-1 font-mono tabular-nums text-[9.5px] px-1.5 py-0.5 rounded-[3px] border border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] shrink-0">
                <Link2 className="w-2.5 h-2.5 text-[var(--amber)]" />
                L{activeMapping.py_lines[0]} ↔ C L{activeMapping.c_lines[0]}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Inline Scrubbed Notice or Repair Diff Explanation Strip */}
      {(cSourceMode === 'scrubbed' && hasSecrets) ||
      (pyPassMode === 'diff' && !isStub) ||
      (pyPassMode === 'pass1' && !isStub) ? (
        <div className="shrink-0 grid grid-cols-2 border-b border-[var(--border)] bg-[var(--bg-surface)] text-[10.5px]">
          <div className="px-3 py-1.5 border-r border-[var(--border)] flex items-center gap-2 min-w-0">
            {cSourceMode === 'scrubbed' && hasSecrets ? (
              <>
                <Lock className="w-3 h-3 text-[var(--amber)] shrink-0" />
                <span className="text-[var(--amber)] truncate">
                  Real key redacted locally →{' '}
                  <span className="font-mono">
                    &quot;{module.scrubbed_secrets[0].placeholder}&quot;
                  </span>
                </span>
              </>
            ) : (
              <span className="text-[var(--text-muted)] font-mono text-[10px]">
                Hover gutter bars for gcov execution counts
              </span>
            )}
          </div>

          <div className="px-3 py-1.5 flex items-center gap-2 min-w-0">
            {pyPassMode === 'diff' && !isStub ? (
              <span className="text-[var(--text-secondary)] truncate">
                <span className="font-mono text-[var(--crimson)] mr-1.5">-</span>
                <span className="font-mono text-[var(--accent)] mr-1.5">+</span>
                {diffExplanation}
              </span>
            ) : pyPassMode === 'pass1' && !isStub ? (
              <span className="text-[var(--crimson)] truncate">
                Viewing buggy Pass@1 draft — switch to Diff View to inspect fix.
              </span>
            ) : (
              <span className="text-[var(--text-muted)] font-mono text-[10px]">
                Click any Python line to map C source
              </span>
            )}
          </div>
        </div>
      ) : null}

      {/* Dual Monaco Panes */}
      <div className="flex-1 min-h-0 grid grid-cols-2">
        <div className="min-h-0 min-w-0 border-r border-[var(--border)] bg-[var(--bg-canvas)]">
          <Editor
            height="100%"
            language="c"
            value={displayedC}
            theme={monacoTheme}
            onMount={handleCMount}
            options={BASE_EDITOR_OPTIONS}
          />
        </div>
        <div className="min-h-0 min-w-0 bg-[var(--bg-canvas)]">
          {pyPassMode === 'diff' && !isStub ? (
            <DiffEditor
              height="100%"
              language="python"
              original={pass1Python}
              modified={repairedPython}
              theme={monacoTheme}
              options={{
                ...BASE_EDITOR_OPTIONS,
                renderSideBySide: false,
                ignoreTrimWhitespace: true,
                originalEditable: false,
                renderOverviewRuler: false,
              }}
            />
          ) : (
            <Editor
              height="100%"
              language="python"
              value={displayedPython}
              theme={monacoTheme}
              onMount={handlePyMount}
              options={BASE_EDITOR_OPTIONS}
            />
          )}
        </div>
      </div>
    </div>
  );
};

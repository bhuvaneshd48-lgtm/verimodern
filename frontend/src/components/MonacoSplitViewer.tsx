import React, { useEffect, useRef, useState } from 'react';
import Editor, { type OnMount } from '@monaco-editor/react';
import type * as Monaco from 'monaco-editor';
import { Link2, Sparkles } from 'lucide-react';
import type { LineMapEntry } from '../types/verimodern';
import type { ThemeMode } from './TopCommandBar';

interface MonacoSplitViewerProps {
  theme: ThemeMode;
  cCode: string;
  pythonCode: string;
  optimizedCode: string | null;
  showOptimized: boolean;
  onToggleOptimized: (next: boolean) => void;
  lineMap: LineMapEntry[];
  isAutoFixed: boolean;
  hasOptimized: boolean;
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
  glyphMargin: true,
  folding: false,
  lineNumbersMinChars: 3,
  renderLineHighlight: 'none',
  overviewRulerBorder: false,
  overviewRulerLanes: 0,
  hideCursorInOverviewRuler: true,
  padding: { top: 12, bottom: 12 },
  automaticLayout: true,
  scrollbar: {
    verticalScrollbarSize: 6,
    horizontalScrollbarSize: 6,
    alwaysConsumeMouseWheel: false,
  },
};

export const MonacoSplitViewer: React.FC<MonacoSplitViewerProps> = ({
  theme,
  cCode,
  pythonCode,
  optimizedCode,
  showOptimized,
  onToggleOptimized,
  lineMap,
  isAutoFixed,
  hasOptimized,
}) => {
  const cEditorRef = useRef<Monaco.editor.IStandaloneCodeEditor | null>(null);
  const pyEditorRef = useRef<Monaco.editor.IStandaloneCodeEditor | null>(null);
  const monacoRef = useRef<typeof Monaco | null>(null);
  const cDecorationsRef =
    useRef<Monaco.editor.IEditorDecorationsCollection | null>(null);
  const pyDecorationsRef =
    useRef<Monaco.editor.IEditorDecorationsCollection | null>(null);
  const lineMapRef = useRef<LineMapEntry[]>(lineMap);
  const isAutoFixedRef = useRef<boolean>(isAutoFixed);

  const [activeMapping, setActiveMapping] = useState<LineMapEntry | null>(null);

  lineMapRef.current = lineMap;
  isAutoFixedRef.current = isAutoFixed;

  const monacoTheme = theme === 'light' ? LIGHT_THEME : DARK_THEME;
  const displayedPython =
    showOptimized && optimizedCode ? optimizedCode : pythonCode;

  // Live-sync both Monaco panes when Dark/Light mode toggles
  useEffect(() => {
    if (monacoRef.current) {
      monacoRef.current.editor.setTheme(monacoTheme);
    }
  }, [monacoTheme]);

  const applyHighlight = (entry: LineMapEntry | null) => {
    const monaco = monacoRef.current;
    const cEditor = cEditorRef.current;
    const pyEditor = pyEditorRef.current;
    if (!monaco || !cEditor || !pyEditor) return;

    if (!cDecorationsRef.current) {
      cDecorationsRef.current = cEditor.createDecorationsCollection();
    }
    if (!pyDecorationsRef.current) {
      pyDecorationsRef.current = pyEditor.createDecorationsCollection();
    }

    if (!entry) {
      cDecorationsRef.current.clear();
      pyDecorationsRef.current.clear();
      setActiveMapping(null);
      return;
    }

    const useAmber = isAutoFixedRef.current;
    cDecorationsRef.current.set([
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

    cEditor.revealLineInCenter(entry.c_lines[0]);
    setActiveMapping(entry);
  };

  useEffect(() => {
    applyHighlight(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cCode, showOptimized]);

  const handleCMount: OnMount = (editor, monaco) => {
    cEditorRef.current = editor;
    monacoRef.current = monaco;
    defineThemes(monaco);
    monaco.editor.setTheme(monacoTheme);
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
      {/* Split Header Bar */}
      <div className="h-[34px] shrink-0 grid grid-cols-2 border-b border-[var(--border)] bg-[var(--bg-surface-alt)] transition-colors duration-200">
        <div className="px-3 flex items-center justify-between border-r border-[var(--border)]">
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--text-secondary)]" />
            <span className="text-[11px] font-medium text-[var(--text-primary)]">
              Original C Binary Source
            </span>
          </div>
          <span className="font-mono text-[10px] text-[var(--text-muted)]">
            gcc -O0 --coverage
          </span>
        </div>

        <div className="px-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] shrink-0" />
            <span className="text-[11px] font-medium text-[var(--text-primary)] truncate">
              {showOptimized && optimizedCode
                ? 'Optimized Python 3'
                : 'Modernized Python 3'}
            </span>
            {activeMapping && (
              <span className="hidden xl:inline-flex items-center gap-1 font-mono tabular-nums text-[9.5px] px-1.5 py-0.5 rounded-[3px] border border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]">
                <Link2 className="w-2.5 h-2.5 text-[var(--amber)]" />
                Py L{activeMapping.py_lines[0]}–{activeMapping.py_lines[1]} ↔ C L
                {activeMapping.c_lines[0]}–{activeMapping.c_lines[1]}
              </span>
            )}
          </div>

          {hasOptimized && optimizedCode ? (
            <div className="flex items-center bg-[var(--bg-canvas)] border border-[var(--border)] rounded-[3px] p-0.5 shrink-0">
              <button
                type="button"
                onClick={() => onToggleOptimized(false)}
                className={`font-mono text-[9.5px] px-1.5 py-0.5 rounded-[2px] transition-colors ${
                  !showOptimized
                    ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Verified
              </button>
              <button
                type="button"
                onClick={() => onToggleOptimized(true)}
                className={`font-mono text-[9.5px] px-1.5 py-0.5 rounded-[2px] flex items-center gap-1 transition-colors ${
                  showOptimized
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Sparkles className="w-2.5 h-2.5" />
                Optimized
              </button>
            </div>
          ) : (
            <span className="font-mono text-[10px] text-[var(--text-muted)]">
              Click any line to map C
            </span>
          )}
        </div>
      </div>

      {/* Dual Monaco Panes */}
      <div className="flex-1 min-h-0 grid grid-cols-2">
        <div className="min-h-0 min-w-0 border-r border-[var(--border)] bg-[var(--bg-canvas)]">
          <Editor
            height="100%"
            language="c"
            value={cCode}
            theme={monacoTheme}
            onMount={handleCMount}
            options={BASE_EDITOR_OPTIONS}
          />
        </div>
        <div className="min-h-0 min-w-0 bg-[var(--bg-canvas)]">
          <Editor
            height="100%"
            language="python"
            value={displayedPython}
            theme={monacoTheme}
            onMount={handlePyMount}
            options={BASE_EDITOR_OPTIONS}
          />
        </div>
      </div>
    </div>
  );
};

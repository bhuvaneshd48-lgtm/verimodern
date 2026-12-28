import React, { useEffect, useRef, useState } from 'react';
import Editor, { type OnMount } from '@monaco-editor/react';
import type * as Monaco from 'monaco-editor';
import { Link2, Sparkles } from 'lucide-react';
import type { LineMapEntry } from '../types/verimodern';

interface MonacoSplitViewerProps {
  cCode: string;
  pythonCode: string;
  optimizedCode: string | null;
  showOptimized: boolean;
  onToggleOptimized: (next: boolean) => void;
  lineMap: LineMapEntry[];
  isAutoFixed: boolean;
  hasOptimized: boolean;
}

const THEME_NAME = 'verimodern-dark';

function defineMatteTheme(monaco: typeof Monaco): void {
  monaco.editor.defineTheme(THEME_NAME, {
    base: 'vs-dark',
    inherit: true,
    rules: [
      { token: 'comment', foreground: '6B7280', fontStyle: 'italic' },
      { token: 'keyword', foreground: 'E4E4E7', fontStyle: 'bold' },
      { token: 'number', foreground: 'F59E0B' },
      { token: 'string', foreground: '10B981' },
      { token: 'type', foreground: '93C5FD' },
      { token: 'identifier', foreground: 'D4D4D8' },
    ],
    colors: {
      'editor.background': '#09090B',
      'editor.foreground': '#FAFAFA',
      'editorLineNumber.foreground': '#52525B',
      'editorLineNumber.activeForeground': '#A1A1AA',
      'editorGutter.background': '#09090B',
      'editor.lineHighlightBackground': '#111114',
      'editor.selectionBackground': '#27272A',
      'editor.inactiveSelectionBackground': '#18181B',
      'editorCursor.foreground': '#10B981',
      'editorIndentGuide.background1': '#18181B',
      'scrollbarSlider.background': '#22222888',
      'scrollbarSlider.hoverBackground': '#32323A',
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
  const cDecorationsRef = useRef<Monaco.editor.IEditorDecorationsCollection | null>(null);
  const pyDecorationsRef = useRef<Monaco.editor.IEditorDecorationsCollection | null>(null);
  const lineMapRef = useRef<LineMapEntry[]>(lineMap);
  const isAutoFixedRef = useRef<boolean>(isAutoFixed);

  const [activeMapping, setActiveMapping] = useState<LineMapEntry | null>(null);

  lineMapRef.current = lineMap;
  isAutoFixedRef.current = isAutoFixed;

  const displayedPython =
    showOptimized && optimizedCode ? optimizedCode : pythonCode;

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

  // Clear stale highlights when switching modules/code
  useEffect(() => {
    applyHighlight(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cCode, showOptimized]);

  const handleCMount: OnMount = (editor, monaco) => {
    cEditorRef.current = editor;
    monacoRef.current = monaco;
    defineMatteTheme(monaco);
    monaco.editor.setTheme(THEME_NAME);
  };

  const handlePyMount: OnMount = (editor, monaco) => {
    pyEditorRef.current = editor;
    monacoRef.current = monaco;
    defineMatteTheme(monaco);
    monaco.editor.setTheme(THEME_NAME);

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
    <div className="flex-1 min-h-0 flex flex-col bg-[#09090B]">
      {/* Split Header Bar */}
      <div className="h-[34px] shrink-0 grid grid-cols-2 border-b border-[#222228] bg-[#0D0D10]">
        <div className="px-3 flex items-center justify-between border-r border-[#222228]">
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#A1A1AA]" />
            <span className="text-[11px] font-medium text-[#FAFAFA]">
              Original C Binary Source
            </span>
          </div>
          <span className="font-mono text-[10px] text-[#A1A1AA]">
            gcc -O0 --coverage
          </span>
        </div>

        <div className="px-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-1.5 h-1.5 rounded-full bg-[#10B981] shrink-0" />
            <span className="text-[11px] font-medium text-[#FAFAFA] truncate">
              {showOptimized && optimizedCode
                ? 'Optimized Python 3'
                : 'Modernized Python 3'}
            </span>
            {activeMapping && (
              <span className="hidden xl:inline-flex items-center gap-1 font-mono tabular-nums text-[9.5px] px-1.5 py-0.5 rounded-[3px] border border-[#222228] bg-[#18181B] text-[#A1A1AA]">
                <Link2 className="w-2.5 h-2.5 text-[#F59E0B]" />
                Py L{activeMapping.py_lines[0]}–{activeMapping.py_lines[1]} ↔ C L
                {activeMapping.c_lines[0]}–{activeMapping.c_lines[1]}
              </span>
            )}
          </div>

          {hasOptimized && optimizedCode ? (
            <div className="flex items-center bg-[#09090B] border border-[#222228] rounded-[3px] p-0.5 shrink-0">
              <button
                type="button"
                onClick={() => onToggleOptimized(false)}
                className={`font-mono text-[9.5px] px-1.5 py-0.5 rounded-[2px] transition-colors ${
                  !showOptimized
                    ? 'bg-[#18181B] text-[#FAFAFA]'
                    : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
                }`}
              >
                Verified
              </button>
              <button
                type="button"
                onClick={() => onToggleOptimized(true)}
                className={`font-mono text-[9.5px] px-1.5 py-0.5 rounded-[2px] flex items-center gap-1 transition-colors ${
                  showOptimized
                    ? 'bg-[#10B981]/15 text-[#10B981]'
                    : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
                }`}
              >
                <Sparkles className="w-2.5 h-2.5" />
                Optimized
              </button>
            </div>
          ) : (
            <span className="font-mono text-[10px] text-[#A1A1AA]">
              Click any line to map C
            </span>
          )}
        </div>
      </div>

      {/* Dual Monaco Panes */}
      <div className="flex-1 min-h-0 grid grid-cols-2">
        <div className="min-h-0 min-w-0 border-r border-[#222228] bg-[#09090B]">
          <Editor
            height="100%"
            language="c"
            value={cCode}
            theme={THEME_NAME}
            onMount={handleCMount}
            options={BASE_EDITOR_OPTIONS}
          />
        </div>
        <div className="min-h-0 min-w-0 bg-[#09090B]">
          <Editor
            height="100%"
            language="python"
            value={displayedPython}
            theme={THEME_NAME}
            onMount={handlePyMount}
            options={BASE_EDITOR_OPTIONS}
          />
        </div>
      </div>
    </div>
  );
};

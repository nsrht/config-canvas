import React, {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Undo,
  Redo,
  RotateCcw,
  Download,
  Upload,
  FileJson,
  Columns2,
  ListTree,
  Code,
  GitCompare,
  Moon,
  Sun,
  Monitor,
  Search,
  Copy,
  Check,
  Share2,
  ShieldCheck,
  Workflow,
  Maximize2,
  Minimize2,
  X,
  AlertTriangle,
  History,
  Wand2,
} from 'lucide-react';
import { useUnifiedHistory } from './hooks/useUnifiedHistory';
import { FormNode, type ExpandCommand } from './components/FormNode';
import { SchemaModal } from './components/SchemaModal';
import type {
  ConfigFormat,
  JsonPath,
  JsonSchema,
  JsonValue,
  ThemePreference,
  VisualEditorMode,
  WorkspaceLayout,
} from './types/json';
import { cn } from './utils/cn';
import {
  computeMatchingPathSet,
  deleteIn,
  duplicateIn,
  moveArrayItemIn,
  renameKeyIn,
  setIn,
} from './utils/jsonUtils';
import {
  detectFormatFromFilename,
  replaceFileExtension,
  stringifyConfig,
} from './utils/formatUtils';
import {
  decodeShareHash,
  downloadFile,
  encodeShareHash,
  handleFileUpload,
} from './utils/fileUtils';
import { exampleFiles } from './utils/examples';
import { detectPresetSchema } from './utils/schemaUtils';
import {
  clearDraft,
  loadDraft,
  loadPreferences,
  saveDraft,
  savePreferences,
  type StoredDraft,
} from './utils/storageUtils';

const LazyJsonEditor = lazy(() => import('./components/JsonEditor'));
const LazyDiffView = lazy(() => import('./components/DiffView'));
const LazyNodeCanvas = lazy(() => import('./components/NodeCanvas'));

function useResolvedDarkTheme(preference: ThemePreference): boolean {
  const [systemDark, setSystemDark] = useState<boolean>(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  if (preference === 'dark') return true;
  if (preference === 'light') return false;
  return systemDark;
}

function PanelLoader({ label }: { label: string }) {
  return (
    <div className="w-full h-full flex items-center justify-center text-sm text-gray-500 dark:text-gray-400">
      Loading {label}...
    </div>
  );
}

export default function App() {
  const initialShared = useMemo(
    () => (typeof window !== 'undefined' ? decodeShareHash(window.location.hash) : null),
    []
  );
  const initialPrefs = useMemo(() => loadPreferences(), []);
  const defaultExample = exampleFiles[0];

  const [fileName, setFileName] = useState<string>(
    initialShared?.fileName ?? defaultExample.fileName
  );
  const [format, setFormat] = useState<ConfigFormat>(
    initialShared?.format ?? defaultExample.format
  );

  const initialContent = initialShared?.content ?? defaultExample.content;
  const {
    currentState,
    originalState,
    updateState,
    updateFromForm,
    undo,
    redo,
    resetToOriginal,
    loadDocument,
    canUndo,
    canRedo,
  } = useUnifiedHistory(initialContent, initialShared?.format ?? defaultExample.format);

  const [themePref, setThemePref] = useState<ThemePreference>(initialPrefs.theme);
  const [visualMode, setVisualMode] = useState<VisualEditorMode>(initialPrefs.visualMode);
  const [layout, setLayout] = useState<WorkspaceLayout>(initialPrefs.layout);
  const [splitRatio, setSplitRatio] = useState<number>(initialPrefs.splitRatio);
  const [isMobile, setIsMobile] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [expandCommand, setExpandCommand] = useState<ExpandCommand>({
    version: 0,
    expanded: true,
  });

  const [activeSchema, setActiveSchema] = useState<JsonSchema | null>(() => {
    const preset = detectPresetSchema(initialShared?.fileName ?? defaultExample.fileName);
    return preset?.schema ?? null;
  });
  const [activeSchemaLabel, setActiveSchemaLabel] = useState<string | null>(() => {
    const preset = detectPresetSchema(initialShared?.fileName ?? defaultExample.fileName);
    return preset?.name ?? null;
  });
  const [isSchemaModalOpen, setIsSchemaModalOpen] = useState(false);

  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [copiedState, setCopiedState] = useState(false);
  const [toast, setToast] = useState<{ message: string; kind: 'info' | 'error' } | null>(null);
  const [recoverableDraft, setRecoverableDraft] = useState<StoredDraft | null>(() => {
    if (initialShared) return null;
    const saved = loadDraft();
    if (saved && saved.currentText !== saved.initialText) {
      return saved;
    }
    return null;
  });

  const fileInputRef = useRef<HTMLInputElement>(null);
  const mainContainerRef = useRef<HTMLElement>(null);
  const isResizingRef = useRef(false);
  const toastTimerRef = useRef<number | null>(null);

  const isDarkTheme = useResolvedDarkTheme(themePref);

  const showToast = useCallback((message: string, kind: 'info' | 'error' = 'info') => {
    setToast({ message, kind });
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3000);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Sync dark class onto <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDarkTheme);
  }, [isDarkTheme]);

  // Persist user preferences
  useEffect(() => {
    savePreferences({ theme: themePref, visualMode, layout, splitRatio });
  }, [themePref, visualMode, layout, splitRatio]);

  // Responsive viewport listener
  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Autosave draft to localStorage when modified
  useEffect(() => {
    if (currentState.text === originalState.text) return;
    const timer = window.setTimeout(() => {
      saveDraft({
        fileName,
        format,
        initialText: originalState.text,
        currentText: currentState.text,
        savedAt: Date.now(),
      });
    }, 600);
    return () => window.clearTimeout(timer);
  }, [fileName, format, originalState.text, currentState.text]);

  const effectiveLayout: WorkspaceLayout =
    isMobile && layout === 'split' ? 'visual' : layout;

  const isDirty = currentState.text !== originalState.text;

  // Single-pass search index shared by both Form and Node views
  const matchingPaths = useMemo(
    () =>
      currentState.hasValidData
        ? computeMatchingPathSet(currentState.parsedData, searchQuery)
        : null,
    [currentState.hasValidData, currentState.parsedData, searchQuery]
  );

  // Format and Download handlers
  const handleFormat = useCallback(() => {
    if (!currentState.isValid || !currentState.hasValidData) return;
    try {
      const formatted = stringifyConfig(currentState.parsedData, format, 2);
      updateState(formatted, false);
      showToast(`Formatted as ${format.toUpperCase()}`);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Formatting failed', 'error');
    }
  }, [currentState.isValid, currentState.hasValidData, currentState.parsedData, format, updateState, showToast]);

  const handleDownload = useCallback(() => {
    downloadFile(fileName, currentState.text, format);
    showToast(`Downloaded ${fileName}`);
  }, [fileName, currentState.text, format, showToast]);

  // Global keyboard shortcuts (Undo / Redo / Save / Format)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;

      const target = e.target as HTMLElement | null;
      const isPlainInput =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') &&
        !target.closest('.cm-editor');

      const key = e.key.toLowerCase();

      if (key === 'z' && !isPlainInput) {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if (key === 'y' && !isPlainInput) {
        e.preventDefault();
        redo();
      } else if (key === 's') {
        e.preventDefault();
        handleDownload();
      } else if (key === 'f' && e.shiftKey) {
        e.preventDefault();
        handleFormat();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [undo, redo, handleDownload, handleFormat]);

  // Resizable split pane drag handlers
  useEffect(() => {
    const onPointerMove = (e: MouseEvent) => {
      if (!isResizingRef.current || !mainContainerRef.current) return;
      const rect = mainContainerRef.current.getBoundingClientRect();
      const pct = ((e.clientX - rect.left) / rect.width) * 100;
      const clamped = Math.max(25, Math.min(75, Math.round(pct)));
      setSplitRatio(clamped);
    };
    const onPointerUp = () => {
      isResizingRef.current = false;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
    window.addEventListener('mousemove', onPointerMove);
    window.addEventListener('mouseup', onPointerUp);
    return () => {
      window.removeEventListener('mousemove', onPointerMove);
      window.removeEventListener('mouseup', onPointerUp);
    };
  }, []);

  const loadNewFile = useCallback(
    (content: string, nextName: string, explicitFormat?: ConfigFormat) => {
      const nextFormat = explicitFormat ?? detectFormatFromFilename(nextName);
      setFileName(nextName);
      setFormat(nextFormat);
      loadDocument(content, nextFormat);
      clearDraft();
      setRecoverableDraft(null);
      setSearchQuery('');

      const preset = detectPresetSchema(nextName);
      if (preset) {
        setActiveSchema(preset.schema);
        setActiveSchemaLabel(preset.name);
      }
    },
    [loadDocument]
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleFileUpload(
        file,
        (content, name) => {
          loadNewFile(content, name);
          showToast(`Loaded ${name}`);
        },
        (errMsg) => showToast(errMsg, 'error')
      );
    }
    e.target.value = '';
  };

  // Drag & Drop file upload anywhere on window
  const handleWindowDragOver = (e: React.DragEvent) => {
    if (e.dataTransfer.types.includes('Files')) {
      e.preventDefault();
      setIsDraggingFile(true);
    }
  };

  const handleWindowDragLeave = (e: React.DragEvent) => {
    if (e.currentTarget === e.target) {
      setIsDraggingFile(false);
    }
  };

  const handleWindowDrop = (e: React.DragEvent) => {
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    e.preventDefault();
    handleFileUpload(
      file,
      (content, name) => {
        loadNewFile(content, name);
        showToast(`Loaded ${name}`);
      },
      (errMsg) => showToast(errMsg, 'error')
    );
  };

  const handleFormatSwitch = (nextFormat: ConfigFormat) => {
    if (nextFormat === format) return;
    if (!currentState.isValid || !currentState.hasValidData) {
      showToast('Fix syntax errors before converting format.', 'error');
      return;
    }
    try {
      const converted = stringifyConfig(currentState.parsedData, nextFormat, 2);
      setFormat(nextFormat);
      setFileName((prev) => replaceFileExtension(prev, nextFormat));
      updateState(converted, true, nextFormat);
      showToast(`Converted to ${nextFormat.toUpperCase()}`);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Conversion failed', 'error');
    }
  };

  // Data mutation callbacks shared by FormNode & NodeCanvas
  const handleChangeValue = useCallback(
    (path: JsonPath, newValue: JsonValue) => {
      if (!currentState.isValid || !currentState.hasValidData) return;
      const nextRoot =
        path.length === 0
          ? newValue
          : setIn(currentState.parsedData as JsonValue, path, newValue);
      updateFromForm(nextRoot);
    },
    [currentState.isValid, currentState.hasValidData, currentState.parsedData, updateFromForm]
  );

  const handleDeleteNode = useCallback(
    (path: JsonPath) => {
      if (!currentState.isValid || !currentState.hasValidData || path.length === 0) return;
      const nextRoot = deleteIn(currentState.parsedData as JsonValue, path);
      updateFromForm(nextRoot);
    },
    [currentState.isValid, currentState.hasValidData, currentState.parsedData, updateFromForm]
  );

  const handleRenameKey = useCallback(
    (parentPath: JsonPath, oldKey: string, newKey: string) => {
      if (!currentState.isValid || !currentState.hasValidData) return;
      const nextRoot = renameKeyIn(
        currentState.parsedData as JsonValue,
        parentPath,
        oldKey,
        newKey
      );
      if (nextRoot === currentState.parsedData) {
        showToast(`Key "${newKey}" already exists.`, 'error');
        return;
      }
      updateFromForm(nextRoot);
    },
    [currentState.isValid, currentState.hasValidData, currentState.parsedData, updateFromForm, showToast]
  );

  const handleDuplicate = useCallback(
    (path: JsonPath) => {
      if (!currentState.isValid || !currentState.hasValidData) return;
      const nextRoot = duplicateIn(currentState.parsedData as JsonValue, path);
      updateFromForm(nextRoot);
    },
    [currentState.isValid, currentState.hasValidData, currentState.parsedData, updateFromForm]
  );

  const handleMoveArrayItem = useCallback(
    (arrayPath: JsonPath, fromIndex: number, toIndex: number) => {
      if (!currentState.isValid || !currentState.hasValidData) return;
      const nextRoot = moveArrayItemIn(
        currentState.parsedData as JsonValue,
        arrayPath,
        fromIndex,
        toIndex
      );
      updateFromForm(nextRoot);
    },
    [currentState.isValid, currentState.hasValidData, currentState.parsedData, updateFromForm]
  );

  const handleReplaceRoot = useCallback(
    (nextRoot: JsonValue) => {
      if (!currentState.isValid) return;
      updateFromForm(nextRoot);
    },
    [currentState.isValid, updateFromForm]
  );

  const handleEditorChange = useCallback(
    (value: string) => {
      updateState(value, false);
    },
    [updateState]
  );

  const handleCopyContent = async () => {
    try {
      await navigator.clipboard.writeText(currentState.text);
      setCopiedState(true);
      showToast('Copied to clipboard');
      window.setTimeout(() => setCopiedState(false), 1500);
    } catch {
      showToast('Clipboard permission denied', 'error');
    }
  };

  const handleCopyPath = useCallback(
    async (jsonPath: string) => {
      try {
        await navigator.clipboard.writeText(jsonPath);
        showToast(`Copied path: ${jsonPath}`);
      } catch {
        showToast(jsonPath);
      }
    },
    [showToast]
  );

  const handleShareUrl = async () => {
    const hash = encodeShareHash({
      fileName,
      format,
      content: currentState.text,
    });
    if (!hash) {
      showToast('File is too large for URL hash sharing (max ~12 KB).', 'error');
      return;
    }
    const shareUrl = `${window.location.origin}${window.location.pathname}${hash}`;
    window.history.replaceState(null, '', hash);
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast('Shareable local link copied to clipboard');
    } catch {
      showToast('Updated URL hash for sharing');
    }
  };

  const cycleTheme = () => {
    setThemePref((prev) =>
      prev === 'light' ? 'dark' : prev === 'dark' ? 'system' : 'light'
    );
  };

  // Correct DiffView text: when valid use actual text; when invalid fall back to last valid snapshot
  const diffCurrentText = useMemo(() => {
    if (currentState.isValid) return currentState.text;
    if (currentState.hasValidData) {
      try {
        return stringifyConfig(currentState.parsedData, format, 2);
      } catch {
        return currentState.text;
      }
    }
    return '';
  }, [currentState.isValid, currentState.text, currentState.hasValidData, currentState.parsedData, format]);

  const showVisualPane = effectiveLayout === 'visual' || effectiveLayout === 'split';
  const showCodePane = effectiveLayout === 'code' || effectiveLayout === 'split';

  return (
    <div
      className="flex flex-col h-screen bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100 font-sans transition-colors overflow-hidden"
      onDragOver={handleWindowDragOver}
      onDragLeave={handleWindowDragLeave}
      onDrop={handleWindowDrop}
    >
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept=".json,.jsonc,.yaml,.yml,.toml"
        className="hidden"
      />

      {/* Full-window file drop overlay */}
      {isDraggingFile && (
        <div className="fixed inset-0 z-50 bg-blue-600/15 dark:bg-blue-500/20 backdrop-blur-xs border-4 border-dashed border-blue-500 flex items-center justify-center pointer-events-none">
          <div className="bg-white dark:bg-gray-800 px-6 py-4 rounded-xl shadow-xl border border-blue-200 dark:border-blue-700 text-center">
            <Upload className="mx-auto mb-2 text-blue-600 dark:text-blue-400" size={28} />
            <p className="font-semibold text-base">Drop config file to open</p>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
              Supports JSON, JSONC, YAML, and TOML (100% local)
            </p>
          </div>
        </div>
      )}

      {/* Top Toolbar */}
      <header className="flex flex-wrap items-center justify-between px-3 py-2 bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800 shadow-2xs gap-2 z-20">
        {/* Left: Brand, File Controls, History */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 pr-1">
            <FileJson className="text-blue-600 dark:text-blue-400 shrink-0" size={20} />
            <h1 className="font-bold text-base tracking-tight hidden sm:block">ConfigCanvas</h1>
          </div>

          <div className="h-5 w-px bg-gray-200 dark:bg-gray-700 hidden sm:block" />

          {/* Editable filename & format */}
          <div className="flex items-center gap-1 bg-gray-100 dark:bg-gray-800 rounded-md px-2 py-1 border border-gray-200 dark:border-gray-700">
            <input
              type="text"
              value={fileName}
              onChange={(e) => setFileName(e.target.value)}
              aria-label="Document filename"
              className="bg-transparent text-xs font-mono w-28 sm:w-36 outline-none text-gray-800 dark:text-gray-200"
            />
            {isDirty && (
              <span
                className="w-2 h-2 rounded-full bg-amber-500 shrink-0"
                title="Unsaved changes"
              />
            )}
            <select
              value={format}
              onChange={(e) => handleFormatSwitch(e.target.value as ConfigFormat)}
              aria-label="Config format"
              title="Switch / convert config format"
              className="text-[11px] font-semibold uppercase bg-white dark:bg-gray-700 text-blue-700 dark:text-blue-300 rounded px-1.5 py-0.5 outline-none cursor-pointer border border-gray-200 dark:border-gray-600"
            >
              <option value="json">JSON</option>
              <option value="jsonc">JSONC</option>
              <option value="yaml">YAML</option>
              <option value="toml">TOML</option>
            </select>
          </div>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1 px-2 py-1 text-xs font-medium bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-md border border-gray-200 dark:border-gray-700"
            title="Upload config file (or drag & drop anywhere)"
          >
            <Upload size={13} /> <span className="hidden md:inline">Open</span>
          </button>

          <select
            aria-label="Load example file"
            className="px-2 py-1 text-xs font-medium bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-md border border-gray-200 dark:border-gray-700 outline-none cursor-pointer"
            onChange={(e) => {
              const ex = exampleFiles.find((item) => item.id === e.target.value);
              if (ex) {
                loadNewFile(ex.content, ex.fileName, ex.format);
                showToast(`Loaded example: ${ex.fileName}`);
              }
            }}
            value=""
          >
            <option value="" disabled>
              Examples
            </option>
            {exampleFiles.map((ex) => (
              <option key={ex.id} value={ex.id}>
                {ex.label}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-0.5 pl-1">
            <button
              type="button"
              onClick={undo}
              disabled={!canUndo}
              className="p-1.5 rounded hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-40"
              title="Undo (Ctrl/Cmd+Z)"
              aria-label="Undo"
            >
              <Undo size={16} />
            </button>
            <button
              type="button"
              onClick={redo}
              disabled={!canRedo}
              className="p-1.5 rounded hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-40"
              title="Redo (Ctrl/Cmd+Shift+Z)"
              aria-label="Redo"
            >
              <Redo size={16} />
            </button>
            <button
              type="button"
              onClick={resetToOriginal}
              disabled={!canUndo}
              className="p-1.5 rounded hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-40"
              title="Reset to original file"
              aria-label="Reset to original"
            >
              <RotateCcw size={16} />
            </button>
          </div>
        </div>

        {/* Right: Visual Mode (Form vs Node), Layout, Schema, Actions, Theme */}
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Visual Editor Mode Switcher: Normal (Form) vs Node Canvas */}
          <div
            className="flex bg-gray-100 dark:bg-gray-800 p-0.5 rounded-md border border-gray-200 dark:border-gray-700"
            role="group"
            aria-label="Visual editor style"
          >
            <button
              type="button"
              onClick={() => {
                setVisualMode('form');
                if (effectiveLayout === 'code' || effectiveLayout === 'diff') {
                  setLayout(isMobile ? 'visual' : 'split');
                }
              }}
              className={cn(
                'flex items-center gap-1 px-2 py-1 text-xs font-medium rounded transition-colors',
                visualMode === 'form'
                  ? 'bg-white dark:bg-gray-700 text-blue-600 dark:text-blue-400 shadow-2xs'
                  : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200'
              )}
              title="Normal Form View"
            >
              <ListTree size={14} /> Form
            </button>
            <button
              type="button"
              onClick={() => {
                setVisualMode('node');
                if (effectiveLayout === 'code' || effectiveLayout === 'diff') {
                  setLayout(isMobile ? 'visual' : 'split');
                }
              }}
              className={cn(
                'flex items-center gap-1 px-2 py-1 text-xs font-medium rounded transition-colors',
                visualMode === 'node'
                  ? 'bg-white dark:bg-gray-700 text-indigo-600 dark:text-indigo-400 shadow-2xs'
                  : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200'
              )}
              title="Node Canvas View (n8n-style interactive graph)"
            >
              <Workflow size={14} /> Node
            </button>
          </div>

          {/* Workspace Layout Switcher */}
          <div
            className="flex bg-gray-100 dark:bg-gray-800 p-0.5 rounded-md border border-gray-200 dark:border-gray-700"
            role="group"
            aria-label="Workspace layout"
          >
            <button
              type="button"
              onClick={() => setLayout('visual')}
              className={cn(
                'p-1.5 rounded transition-colors',
                effectiveLayout === 'visual'
                  ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-white shadow-2xs'
                  : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200'
              )}
              title={visualMode === 'node' ? 'Full Node Canvas' : 'Full Form View'}
              aria-label="Visual only layout"
            >
              {visualMode === 'node' ? <Workflow size={15} /> : <ListTree size={15} />}
            </button>
            {!isMobile && (
              <button
                type="button"
                onClick={() => setLayout('split')}
                className={cn(
                  'p-1.5 rounded transition-colors',
                  effectiveLayout === 'split'
                    ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-white shadow-2xs'
                    : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200'
                )}
                title="Split View (Visual + Code)"
                aria-label="Split layout"
              >
                <Columns2 size={15} />
              </button>
            )}
            <button
              type="button"
              onClick={() => setLayout('code')}
              className={cn(
                'p-1.5 rounded transition-colors',
                effectiveLayout === 'code'
                  ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-white shadow-2xs'
                  : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200'
              )}
              title="Code Editor View"
              aria-label="Code only layout"
            >
              <Code size={15} />
            </button>
            <button
              type="button"
              onClick={() => setLayout('diff')}
              className={cn(
                'p-1.5 rounded transition-colors',
                effectiveLayout === 'diff'
                  ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-white shadow-2xs'
                  : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200'
              )}
              title="Diff View"
              aria-label="Diff layout"
            >
              <GitCompare size={15} />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setIsSchemaModalOpen(true)}
            className={cn(
              'flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-md border transition-colors',
              activeSchema
                ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800'
                : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:bg-gray-200 dark:hover:bg-gray-700'
            )}
            title={activeSchemaLabel ? `Schema: ${activeSchemaLabel}` : 'Configure JSON Schema'}
          >
            <ShieldCheck size={14} />
            <span className="hidden lg:inline">
              {activeSchemaLabel ? activeSchemaLabel : 'Schema'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleFormat}
            disabled={!currentState.isValid}
            className="flex items-center gap-1 px-2 py-1 text-xs font-medium bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-md border border-gray-200 dark:border-gray-700 disabled:opacity-40"
            title="Format document (Ctrl/Cmd+Shift+F)"
          >
            <Wand2 size={13} /> <span className="hidden xl:inline">Format</span>
          </button>

          <button
            type="button"
            onClick={handleCopyContent}
            className="p-1.5 rounded-md bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 border border-gray-200 dark:border-gray-700"
            title="Copy raw content"
            aria-label="Copy content"
          >
            {copiedState ? <Check size={15} className="text-green-600" /> : <Copy size={15} />}
          </button>

          <button
            type="button"
            onClick={handleShareUrl}
            className="p-1.5 rounded-md bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 border border-gray-200 dark:border-gray-700"
            title="Copy local share link (#data=...)"
            aria-label="Share via URL"
          >
            <Share2 size={15} />
          </button>

          <button
            type="button"
            onClick={handleDownload}
            className="flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-blue-600 hover:bg-blue-700 text-white rounded-md shadow-2xs"
            title="Download file (Ctrl/Cmd+S)"
          >
            <Download size={14} /> <span className="hidden sm:inline">Download</span>
          </button>

          <button
            type="button"
            onClick={cycleTheme}
            className="p-1.5 rounded-md hover:bg-gray-100 dark:hover:bg-gray-800 border border-transparent hover:border-gray-200 dark:hover:border-gray-700"
            title={`Theme: ${themePref} (click to switch)`}
            aria-label={`Switch theme (current: ${themePref})`}
          >
            {themePref === 'dark' ? (
              <Moon size={16} />
            ) : themePref === 'light' ? (
              <Sun size={16} />
            ) : (
              <Monitor size={16} />
            )}
          </button>
        </div>
      </header>

      {/* Draft Recovery Banner */}
      {recoverableDraft && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 bg-blue-50 dark:bg-blue-950/60 border-b border-blue-200 dark:border-blue-800 text-xs text-blue-900 dark:text-blue-200">
          <div className="flex items-center gap-2">
            <History size={14} className="shrink-0" />
            <span>
              Unsaved local draft found for <strong>{recoverableDraft.fileName}</strong> (saved{' '}
              {new Date(recoverableDraft.savedAt).toLocaleTimeString()}).
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setFileName(recoverableDraft.fileName);
                setFormat(recoverableDraft.format);
                loadDocument(recoverableDraft.initialText, recoverableDraft.format);
                updateState(recoverableDraft.currentText, true, recoverableDraft.format);
                setRecoverableDraft(null);
                showToast('Restored local draft');
              }}
              className="px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-700 text-white font-medium"
            >
              Restore Draft
            </button>
            <button
              type="button"
              onClick={() => {
                clearDraft();
                setRecoverableDraft(null);
              }}
              className="px-2 py-1 rounded hover:bg-blue-100 dark:hover:bg-blue-900/50"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Non-overlapping Syntax Error Bar */}
      {!currentState.isValid && (
        <div
          role="alert"
          className="flex items-center gap-2 px-4 py-2 bg-red-50 dark:bg-red-950/70 border-b border-red-200 dark:border-red-800 text-xs text-red-800 dark:text-red-200"
        >
          <AlertTriangle size={15} className="shrink-0 text-red-600 dark:text-red-400" />
          <span className="font-semibold">Invalid {format.toUpperCase()} syntax:</span>
          <span className="font-mono truncate flex-1">
            {currentState.error ?? 'Syntax error'}
          </span>
          <span className="hidden sm:inline text-red-600 dark:text-red-300 shrink-0">
            Visual sync paused until fixed
          </span>
        </div>
      )}

      {/* Main Workspace */}
      <main
        ref={mainContainerRef}
        className="flex-1 flex flex-col md:flex-row overflow-hidden relative"
      >
        {/* Visual Pane (Form OR n8n-style Node Canvas) */}
        {showVisualPane && (
          <section
            style={
              effectiveLayout === 'split' && !isMobile
                ? { width: `${splitRatio}%` }
                : undefined
            }
            className={cn(
              'flex flex-col h-full overflow-hidden bg-white dark:bg-gray-900 relative',
              effectiveLayout === 'split' ? 'shrink-0' : 'w-full'
            )}
          >
            {/* Search & Tree Controls Bar */}
            <div className="flex items-center gap-2 px-3 py-2 border-b border-gray-200 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-900">
              <div className="relative flex-1">
                <Search className="h-3.5 w-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Search field, path, or value..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="block w-full pl-8 pr-7 py-1.5 text-xs sm:text-sm border border-gray-300 dark:border-gray-700 rounded-md bg-white dark:bg-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    aria-label="Clear search"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              {visualMode === 'form' && (
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setExpandCommand((prev) => ({
                        version: prev.version + 1,
                        expanded: true,
                      }))
                    }
                    className="p-1.5 rounded hover:bg-gray-200 dark:hover:bg-gray-800 text-gray-600 dark:text-gray-300"
                    title="Expand all"
                    aria-label="Expand all fields"
                  >
                    <Maximize2 size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setExpandCommand((prev) => ({
                        version: prev.version + 1,
                        expanded: false,
                      }))
                    }
                    className="p-1.5 rounded hover:bg-gray-200 dark:hover:bg-gray-800 text-gray-600 dark:text-gray-300"
                    title="Collapse all"
                    aria-label="Collapse all fields"
                  >
                    <Minimize2 size={14} />
                  </button>
                </div>
              )}
            </div>

            {/* Visual Editor Body */}
            <div
              className={cn(
                'flex-1 overflow-auto relative',
                visualMode === 'form' && 'p-4',
                !currentState.isValid && 'pointer-events-none opacity-60'
              )}
            >
              {currentState.hasValidData ? (
                visualMode === 'node' ? (
                  <Suspense fallback={<PanelLoader label="Node Canvas" />}>
                    <LazyNodeCanvas
                      data={currentState.parsedData}
                      isValid={currentState.isValid}
                      isDarkTheme={isDarkTheme}
                      matchingPaths={matchingPaths}
                      rootSchema={activeSchema}
                      onChangeValue={handleChangeValue}
                      onDeleteNode={handleDeleteNode}
                      onReplaceRoot={handleReplaceRoot}
                      onNotify={(msg) => showToast(msg)}
                    />
                  </Suspense>
                ) : (
                  <FormNode
                    path={[]}
                    value={currentState.parsedData as JsonValue}
                    onChange={handleChangeValue}
                    onDelete={handleDeleteNode}
                    onRenameKey={handleRenameKey}
                    onDuplicate={handleDuplicate}
                    onMoveArrayItem={handleMoveArrayItem}
                    onCopyPath={handleCopyPath}
                    isRoot={true}
                    matchingPaths={matchingPaths}
                    expandCommand={expandCommand}
                    rootSchema={activeSchema}
                  />
                )
              ) : (
                <div className="text-gray-500 dark:text-gray-400 italic p-6 text-center text-sm">
                  No valid data to display. Fix syntax errors in the Code editor to resume.
                </div>
              )}
            </div>
          </section>
        )}

        {/* Resizable Split Divider */}
        {effectiveLayout === 'split' && !isMobile && (
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize split panels"
            onMouseDown={() => {
              isResizingRef.current = true;
              document.body.style.cursor = 'col-resize';
              document.body.style.userSelect = 'none';
            }}
            className="w-1.5 bg-gray-200 dark:bg-gray-800 hover:bg-blue-500 dark:hover:bg-blue-500 cursor-col-resize transition-colors shrink-0"
          />
        )}

        {/* Code Pane */}
        {showCodePane && (
          <section className="flex-1 h-full overflow-hidden min-w-0">
            <Suspense fallback={<PanelLoader label="Code Editor" />}>
              <LazyJsonEditor
                codeText={currentState.text}
                onChange={handleEditorChange}
                isDarkTheme={isDarkTheme}
                format={format}
              />
            </Suspense>
          </section>
        )}

        {/* Diff Pane */}
        {effectiveLayout === 'diff' && (
          <section className="w-full h-full p-3 bg-gray-100 dark:bg-gray-950 overflow-hidden">
            <Suspense fallback={<PanelLoader label="Diff View" />}>
              <LazyDiffView
                originalText={originalState.text}
                currentText={diffCurrentText}
                originalData={originalState.parsedData}
                currentData={currentState.parsedData}
                format={format}
                isInvalid={!currentState.isValid}
              />
            </Suspense>
          </section>
        )}
      </main>

      {/* Schema Modal */}
      <SchemaModal
        isOpen={isSchemaModalOpen}
        activeSchema={activeSchema}
        activeSchemaLabel={activeSchemaLabel}
        onSelectSchema={(schema, label) => {
          setActiveSchema(schema);
          setActiveSchemaLabel(label);
          showToast(label ? `Schema applied: ${label}` : 'Schema cleared');
        }}
        onClose={() => setIsSchemaModalOpen(false)}
      />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className={cn(
            'fixed bottom-4 right-4 z-50 px-3.5 py-2 rounded-lg shadow-lg text-xs font-medium border transition-all',
            toast.kind === 'error'
              ? 'bg-red-600 text-white border-red-700'
              : 'bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900 border-gray-800 dark:border-gray-300'
          )}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}

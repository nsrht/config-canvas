import type {
  ConfigFormat,
  ThemePreference,
  VisualEditorMode,
  WorkspaceLayout,
} from '../types/json';

const PREFS_KEY = 'config-canvas:prefs:v2';
const DRAFT_KEY = 'config-canvas:draft:v2';

export interface StoredPreferences {
  theme: ThemePreference;
  visualMode: VisualEditorMode;
  layout: WorkspaceLayout;
  splitRatio: number;
}

export interface StoredDraft {
  fileName: string;
  format: ConfigFormat;
  initialText: string;
  currentText: string;
  savedAt: number;
}

const DEFAULT_PREFS: StoredPreferences = {
  theme: 'system',
  visualMode: 'form',
  layout: 'split',
  splitRatio: 50,
};

export function loadPreferences(): StoredPreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<StoredPreferences>;
    return {
      theme:
        parsed.theme === 'light' || parsed.theme === 'dark' || parsed.theme === 'system'
          ? parsed.theme
          : DEFAULT_PREFS.theme,
      visualMode:
        parsed.visualMode === 'form' || parsed.visualMode === 'node'
          ? parsed.visualMode
          : DEFAULT_PREFS.visualMode,
      layout:
        parsed.layout === 'split' ||
        parsed.layout === 'visual' ||
        parsed.layout === 'code' ||
        parsed.layout === 'diff'
          ? parsed.layout
          : DEFAULT_PREFS.layout,
      splitRatio:
        typeof parsed.splitRatio === 'number' && parsed.splitRatio >= 20 && parsed.splitRatio <= 80
          ? parsed.splitRatio
          : DEFAULT_PREFS.splitRatio,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function savePreferences(prefs: StoredPreferences): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota or private mode restrictions
  }
}

export function loadDraft(): StoredDraft | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredDraft>;
    if (
      typeof parsed.fileName === 'string' &&
      typeof parsed.initialText === 'string' &&
      typeof parsed.currentText === 'string' &&
      typeof parsed.savedAt === 'number' &&
      (parsed.format === 'json' ||
        parsed.format === 'jsonc' ||
        parsed.format === 'yaml' ||
        parsed.format === 'toml')
    ) {
      return parsed as StoredDraft;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveDraft(draft: StoredDraft): void {
  try {
    // Skip saving huge documents (> 500 KB) to localStorage
    if (draft.currentText.length + draft.initialText.length > 500_000) return;
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // Ignore storage errors
  }
}

export function clearDraft(): void {
  try {
    localStorage.removeItem(DRAFT_KEY);
  } catch {
    // Ignore storage errors
  }
}

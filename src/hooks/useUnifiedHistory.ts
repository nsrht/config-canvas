import { useReducer, useCallback } from 'react';
import type { ConfigFormat, JsonValue } from '../types/json';
import { parseConfig, stringifyConfig } from '../utils/formatUtils';

export interface HistoryState {
  text: string;
  parsedData: JsonValue | undefined;
  hasValidData: boolean;
  isValid: boolean;
  error: string | null;
  timestamp: number;
}

interface HistoryStore {
  entries: HistoryState[];
  index: number;
}

type HistoryAction =
  | {
      type: 'UPDATE_TEXT';
      newText: string;
      format: ConfigFormat;
      fromForm: boolean;
      now: number;
    }
  | {
      type: 'UPDATE_DATA';
      newData: JsonValue;
      newText: string;
      now: number;
    }
  | { type: 'UNDO' }
  | { type: 'REDO' }
  | { type: 'RESET_TO_ORIGINAL' }
  | { type: 'LOAD_DOCUMENT'; text: string; format: ConfigFormat; now: number };

const GROUPING_INTERVAL_MS = 1000;
const MAX_HISTORY_ENTRIES = 100;

function createInitialEntry(
  text: string,
  format: ConfigFormat,
  now: number
): HistoryState {
  const { data, isValid, error } = parseConfig(text, format);
  return {
    text,
    parsedData: isValid ? data : undefined,
    hasValidData: isValid,
    isValid,
    error,
    timestamp: now,
  };
}

function appendEntry(
  store: HistoryStore,
  nextEntry: HistoryState,
  allowGrouping: boolean
): HistoryStore {
  const current = store.entries[store.index];
  if (nextEntry.text === current.text && nextEntry.isValid === current.isValid) {
    return store;
  }

  const branch = store.entries.slice(0, store.index + 1);
  const timeSinceLastEdit = nextEntry.timestamp - current.timestamp;

  if (allowGrouping && branch.length > 1 && timeSinceLastEdit < GROUPING_INTERVAL_MS) {
    branch[branch.length - 1] = nextEntry;
    return { entries: branch, index: branch.length - 1 };
  }

  const combined = [...branch, nextEntry];
  if (combined.length > MAX_HISTORY_ENTRIES) {
    // Always preserve index 0 (original document) and drop oldest intermediate edit
    const trimmed = [combined[0], ...combined.slice(combined.length - (MAX_HISTORY_ENTRIES - 1))];
    return { entries: trimmed, index: trimmed.length - 1 };
  }

  return { entries: combined, index: combined.length - 1 };
}

function historyReducer(store: HistoryStore, action: HistoryAction): HistoryStore {
  switch (action.type) {
    case 'UPDATE_TEXT': {
      const current = store.entries[store.index];
      if (action.newText === current.text) return store;

      const { data, isValid, error } = parseConfig(action.newText, action.format);
      const nextEntry: HistoryState = {
        text: action.newText,
        parsedData: isValid ? data : current.parsedData,
        hasValidData: isValid ? true : current.hasValidData,
        isValid,
        error,
        timestamp: action.now,
      };
      return appendEntry(store, nextEntry, !action.fromForm);
    }

    case 'UPDATE_DATA': {
      const nextEntry: HistoryState = {
        text: action.newText,
        parsedData: action.newData,
        hasValidData: true,
        isValid: true,
        error: null,
        timestamp: action.now,
      };
      return appendEntry(store, nextEntry, false);
    }

    case 'UNDO':
      return {
        ...store,
        index: Math.max(0, store.index - 1),
      };

    case 'REDO':
      return {
        ...store,
        index: Math.min(store.entries.length - 1, store.index + 1),
      };

    case 'RESET_TO_ORIGINAL':
      return {
        ...store,
        index: 0,
      };

    case 'LOAD_DOCUMENT': {
      const entry = createInitialEntry(action.text, action.format, action.now);
      return { entries: [entry], index: 0 };
    }
  }
}

export function useUnifiedHistory(initialText: string, format: ConfigFormat = 'json') {
  const [store, dispatch] = useReducer(
    historyReducer,
    { initialText, format },
    ({ initialText: init, format: fmt }) => ({
      entries: [createInitialEntry(init, fmt, Date.now())],
      index: 0,
    })
  );

  const currentState = store.entries[store.index];
  const originalState = store.entries[0];

  const updateState = useCallback(
    (newText: string, fromForm = false, overrideFormat?: ConfigFormat) => {
      dispatch({
        type: 'UPDATE_TEXT',
        newText,
        format: overrideFormat ?? format,
        fromForm,
        now: Date.now(),
      });
    },
    [format]
  );

  const updateFromForm = useCallback(
    (newData: JsonValue, overrideFormat?: ConfigFormat) => {
      const targetFormat = overrideFormat ?? format;
      try {
        const newText = stringifyConfig(newData, targetFormat);
        dispatch({
          type: 'UPDATE_DATA',
          newData,
          newText,
          now: Date.now(),
        });
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Failed to serialize document';
        dispatch({
          type: 'UPDATE_TEXT',
          newText: currentState.text,
          format: targetFormat,
          fromForm: true,
          now: Date.now(),
        });
        console.error(message);
      }
    },
    [format, currentState.text]
  );

  const undo = useCallback(() => {
    dispatch({ type: 'UNDO' });
  }, []);

  const redo = useCallback(() => {
    dispatch({ type: 'REDO' });
  }, []);

  const resetToOriginal = useCallback(() => {
    dispatch({ type: 'RESET_TO_ORIGINAL' });
  }, []);

  const loadDocument = useCallback(
    (text: string, nextFormat?: ConfigFormat) => {
      dispatch({
        type: 'LOAD_DOCUMENT',
        text,
        format: nextFormat ?? format,
        now: Date.now(),
      });
    },
    [format]
  );

  return {
    currentState,
    originalState,
    historyLength: store.entries.length,
    currentIndex: store.index,
    updateState,
    updateFromForm,
    undo,
    redo,
    resetToOriginal,
    loadDocument,
    canUndo: store.index > 0,
    canRedo: store.index < store.entries.length - 1,
  };
}

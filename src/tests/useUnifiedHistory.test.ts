import { describe, it, expect } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useUnifiedHistory } from '../hooks/useUnifiedHistory';
import { LosslessNumber } from 'lossless-json';
import type { JsonObject } from '../types/json';

describe('useUnifiedHistory', () => {
  it('initializes with valid json', () => {
    const { result } = renderHook(() => useUnifiedHistory('{"a": 1}'));
    expect(result.current.currentState.isValid).toBe(true);
    expect(result.current.currentState.hasValidData).toBe(true);
    expect(result.current.currentState.parsedData).toEqual({ a: new LosslessNumber('1') });
  });

  it('supports valid root null JSON', () => {
    const { result } = renderHook(() => useUnifiedHistory('null'));
    expect(result.current.currentState.isValid).toBe(true);
    expect(result.current.currentState.hasValidData).toBe(true);
    expect(result.current.currentState.parsedData).toBeNull();
  });

  it('handles invalid json, preserves text, and keeps last valid parsedData', () => {
    const { result } = renderHook(() => useUnifiedHistory('{"a": 1}'));
    act(() => {
      result.current.updateState('{"a": ', false);
    });
    expect(result.current.currentState.isValid).toBe(false);
    expect(result.current.currentState.text).toBe('{"a": ');
    expect(result.current.currentState.error).toBeTruthy();
    expect(result.current.currentState.parsedData).toEqual({ a: new LosslessNumber('1') });
  });

  it('groups multiple rapid text edits into a single history entry', () => {
    const { result } = renderHook(() => useUnifiedHistory('{"a": 1}'));

    act(() => {
      result.current.updateState('{"a": 12}', false);
    });
    act(() => {
      result.current.updateState('{"a": 123}', false);
    });

    act(() => {
      result.current.undo();
    });

    expect(result.current.currentState.text).toBe('{"a": 1}');
  });

  it('skips redundant identical updates', () => {
    const { result } = renderHook(() => useUnifiedHistory('{"a": 1}'));
    act(() => {
      result.current.updateState('{"a": 1}', false);
    });
    expect(result.current.canUndo).toBe(false);
    expect(result.current.historyLength).toBe(1);
  });

  it('preserves unicode and special field names correctly', () => {
    const text = '{"🚀": "unicode", "field-with-dashes": true, "": "empty key"}';
    const { result } = renderHook(() => useUnifiedHistory(text));
    const data = result.current.currentState.parsedData as JsonObject;
    expect(result.current.currentState.isValid).toBe(true);
    expect(data['🚀']).toBe('unicode');
    expect(data['field-with-dashes']).toBe(true);
    expect(data['']).toBe('empty key');
  });

  it('can undo, redo, resetToOriginal, and loadDocument cleanly', () => {
    const { result } = renderHook(() => useUnifiedHistory('{"a": 1}'));
    act(() => {
      result.current.updateFromForm({ a: new LosslessNumber('2') });
    });
    expect(result.current.canUndo).toBe(true);

    act(() => {
      result.current.undo();
    });
    expect(result.current.currentState.text).toBe('{"a": 1}');

    act(() => {
      result.current.redo();
    });
    expect(result.current.currentState.parsedData).toEqual({ a: new LosslessNumber('2') });

    act(() => {
      result.current.resetToOriginal();
    });
    expect(result.current.currentState.text).toBe('{"a": 1}');

    act(() => {
      result.current.loadDocument('name: demo\ncount: 3\n', 'yaml');
    });
    expect(result.current.canUndo).toBe(false);
    expect(result.current.currentState.isValid).toBe(true);
    expect((result.current.currentState.parsedData as JsonObject).name).toBe('demo');
  });
});

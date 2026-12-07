import * as Diff from 'diff';
import type { ConfigFormat, JsonPath, JsonValue } from '../types/json';
import {
  formatJsonPath,
  isNumericValue,
  isPlainObject,
  sortObjectKeys,
  stringifyJson,
} from './jsonUtils';
import { parseConfig } from './formatUtils';

export interface StructuralDiffItem {
  path: JsonPath;
  pathLabel: string;
  kind: 'added' | 'removed' | 'changed';
  oldValue?: JsonValue;
  newValue?: JsonValue;
}

export interface LineDiffRow {
  type: 'context' | 'added' | 'removed';
  oldLine: number | null;
  newLine: number | null;
  content: string;
}

/**
 * Compute line-by-line diff with optional canonical formatting normalization (never corrupts string values!).
 */
export function computeLineDiff(
  originalText: string,
  currentText: string,
  format: ConfigFormat,
  options: { ignoreFormatting: boolean; sortKeys: boolean }
): LineDiffRow[] {
  let left = originalText;
  let right = currentText;

  if (options.ignoreFormatting || options.sortKeys) {
    const parsedLeft = parseConfig(originalText, format);
    const parsedRight = parseConfig(currentText, format);

    if (parsedLeft.isValid && parsedLeft.data !== undefined) {
      const normalized = options.sortKeys ? sortObjectKeys(parsedLeft.data) : parsedLeft.data;
      left = stringifyJson(normalized, 2);
    }
    if (parsedRight.isValid && parsedRight.data !== undefined) {
      const normalized = options.sortKeys ? sortObjectKeys(parsedRight.data) : parsedRight.data;
      right = stringifyJson(normalized, 2);
    }
  }

  const changes = Diff.diffLines(left, right);
  const rows: LineDiffRow[] = [];
  let oldLine = 1;
  let newLine = 1;

  for (const part of changes) {
    // Split preserving individual lines without an extra trailing empty line
    const rawLines = part.value.split('\n');
    if (rawLines.length > 0 && rawLines[rawLines.length - 1] === '') {
      rawLines.pop();
    }

    for (const line of rawLines) {
      if (part.added) {
        rows.push({ type: 'added', oldLine: null, newLine: newLine++, content: line });
      } else if (part.removed) {
        rows.push({ type: 'removed', oldLine: oldLine++, newLine: null, content: line });
      } else {
        rows.push({ type: 'context', oldLine: oldLine++, newLine: newLine++, content: line });
      }
    }
  }

  return rows;
}

function valuesEqual(a: JsonValue, b: JsonValue): boolean {
  if (a === b) return true;
  if (isNumericValue(a) && isNumericValue(b)) {
    return a.toString() === b.toString();
  }
  return false;
}

/**
 * Compute semantic structural diff between two parsed config trees.
 */
export function computeStructuralDiff(
  original: JsonValue | undefined,
  current: JsonValue | undefined,
  basePath: JsonPath = []
): StructuralDiffItem[] {
  if (original === undefined && current === undefined) return [];
  if (original === undefined) {
    return [
      {
        path: basePath,
        pathLabel: formatJsonPath(basePath),
        kind: 'added',
        newValue: current,
      },
    ];
  }
  if (current === undefined) {
    return [
      {
        path: basePath,
        pathLabel: formatJsonPath(basePath),
        kind: 'removed',
        oldValue: original,
      },
    ];
  }

  if (valuesEqual(original, current)) return [];

  if (isPlainObject(original) && isPlainObject(current)) {
    const items: StructuralDiffItem[] = [];
    const allKeys = Array.from(new Set([...Object.keys(original), ...Object.keys(current)]));
    for (const key of allKeys) {
      const nextPath: JsonPath = [...basePath, key];
      const inOrig = key in original;
      const inCurr = key in current;
      if (!inOrig && inCurr) {
        items.push({
          path: nextPath,
          pathLabel: formatJsonPath(nextPath),
          kind: 'added',
          newValue: current[key],
        });
      } else if (inOrig && !inCurr) {
        items.push({
          path: nextPath,
          pathLabel: formatJsonPath(nextPath),
          kind: 'removed',
          oldValue: original[key],
        });
      } else {
        items.push(...computeStructuralDiff(original[key], current[key], nextPath));
      }
    }
    return items;
  }

  if (Array.isArray(original) && Array.isArray(current)) {
    const items: StructuralDiffItem[] = [];
    const maxLen = Math.max(original.length, current.length);
    for (let i = 0; i < maxLen; i++) {
      const nextPath: JsonPath = [...basePath, i];
      if (i >= original.length) {
        items.push({
          path: nextPath,
          pathLabel: formatJsonPath(nextPath),
          kind: 'added',
          newValue: current[i],
        });
      } else if (i >= current.length) {
        items.push({
          path: nextPath,
          pathLabel: formatJsonPath(nextPath),
          kind: 'removed',
          oldValue: original[i],
        });
      } else {
        items.push(...computeStructuralDiff(original[i], current[i], nextPath));
      }
    }
    return items;
  }

  return [
    {
      path: basePath,
      pathLabel: formatJsonPath(basePath),
      kind: 'changed',
      oldValue: original,
      newValue: current,
    },
  ];
}

export function formatDiffValuePreview(value: JsonValue | undefined): string {
  if (value === undefined) return 'undefined';
  if (value === null) return 'null';
  if (typeof value === 'string') return JSON.stringify(value);
  if (typeof value === 'boolean' || isNumericValue(value)) return value.toString();
  const compact = stringifyJson(value, 0);
  return compact.length > 80 ? `${compact.slice(0, 77)}...` : compact;
}

import { parse, stringify, isLosslessNumber, LosslessNumber } from 'lossless-json';
import type { JsonArray, JsonNodeType, JsonObject, JsonPath, JsonValue } from '../types/json';

export { isLosslessNumber, LosslessNumber };

export function parseJson(text: string): {
  data: JsonValue | undefined;
  isValid: boolean;
  error: string | null;
} {
  try {
    const data = parse(text) as JsonValue;
    return { data, isValid: true, error: null };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Invalid JSON';
    return { data: undefined, isValid: false, error: message };
  }
}

export function stringifyJson(data: JsonValue | undefined, space = 2): string {
  if (data === undefined) return '';
  return stringify(data, undefined, space) ?? '';
}

export function isPlainObject(value: unknown): value is JsonObject {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    !isLosslessNumber(value)
  );
}

export function isNumericValue(value: unknown): value is number | LosslessNumber {
  return typeof value === 'number' || isLosslessNumber(value);
}

export function getNodeType(value: JsonValue): JsonNodeType {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  if (isNumericValue(value)) return 'number';
  if (typeof value === 'boolean') return 'boolean';
  if (typeof value === 'string') return 'string';
  return 'object';
}

export function createDefaultValueForType(type: JsonNodeType): JsonValue {
  switch (type) {
    case 'string':
      return '';
    case 'number':
      return new LosslessNumber('0');
    case 'boolean':
      return false;
    case 'null':
      return null;
    case 'object':
      return {};
    case 'array':
      return [];
  }
}

export function convertValueToType(current: JsonValue, targetType: JsonNodeType): JsonValue {
  const currentType = getNodeType(current);
  if (currentType === targetType) return current;

  switch (targetType) {
    case 'string':
      if (current === null) return '';
      if (isNumericValue(current) || typeof current === 'boolean') return current.toString();
      return '';
    case 'number': {
      if (typeof current === 'string') {
        const trimmed = current.trim();
        if (trimmed) {
          try {
            return new LosslessNumber(trimmed);
          } catch {
            // Fall through to 0
          }
        }
      }
      if (typeof current === 'boolean') return new LosslessNumber(current ? '1' : '0');
      return new LosslessNumber('0');
    }
    case 'boolean':
      if (typeof current === 'string') return current.toLowerCase() === 'true';
      if (isNumericValue(current)) return Number(current.toString()) !== 0;
      return false;
    case 'null':
      return null;
    case 'object':
      return {};
    case 'array':
      return [];
  }
}

export function cloneJsonValue(value: JsonValue): JsonValue {
  if (value === null || typeof value === 'string' || typeof value === 'boolean' || typeof value === 'number') {
    return value;
  }
  if (isLosslessNumber(value)) {
    return new LosslessNumber(value.toString());
  }
  if (Array.isArray(value)) {
    return value.map(cloneJsonValue);
  }
  const cloned: JsonObject = {};
  for (const [key, val] of Object.entries(value)) {
    cloned[key] = cloneJsonValue(val);
  }
  return cloned;
}

export function inferArrayItemTemplate(arr: JsonArray): JsonValue {
  if (arr.length === 0) return '';
  const sample = arr[arr.length - 1];
  const sampleType = getNodeType(sample);
  if (sampleType === 'object' && isPlainObject(sample)) {
    const template: JsonObject = {};
    for (const [k, v] of Object.entries(sample)) {
      template[k] = createDefaultValueForType(getNodeType(v));
    }
    return template;
  }
  return createDefaultValueForType(sampleType);
}

/**
 * Serialize a path into a unique, collision-free string key (even for keys with dots/brackets/empty strings).
 */
export function serializePath(path: JsonPath): string {
  return JSON.stringify(path);
}

/**
 * Format a path into standard readable JSONPath (e.g. $.server["a.b"][0]).
 */
export function formatJsonPath(path: JsonPath): string {
  if (path.length === 0) return '$';
  let result = '$';
  for (const seg of path) {
    if (typeof seg === 'number') {
      result += `[${seg}]`;
    } else if (/^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(seg)) {
      result += `.${seg}`;
    } else {
      result += `[${JSON.stringify(seg)}]`;
    }
  }
  return result;
}

export function pathsEqual(a: JsonPath, b: JsonPath): boolean {
  if (a.length !== b.length) return false;
  return a.every((seg, i) => seg === b[i]);
}

export function isDescendantOrSamePath(ancestor: JsonPath, candidate: JsonPath): boolean {
  if (ancestor.length > candidate.length) return false;
  return ancestor.every((seg, i) => seg === candidate[i]);
}

export function getIn(obj: JsonValue | undefined, path: JsonPath): JsonValue | undefined {
  let current: JsonValue | undefined = obj;
  for (const seg of path) {
    if (Array.isArray(current)) {
      const idx = typeof seg === 'number' ? seg : Number(seg);
      if (!Number.isInteger(idx) || idx < 0 || idx >= current.length) return undefined;
      current = current[idx];
    } else if (isPlainObject(current)) {
      const key = String(seg);
      if (!(key in current)) return undefined;
      current = current[key];
    } else {
      return undefined;
    }
  }
  return current;
}

export function setIn(obj: JsonValue, pathParts: JsonPath, value: JsonValue): JsonValue {
  if (pathParts.length === 0) return value;

  const [first, ...rest] = pathParts;

  if (Array.isArray(obj)) {
    const newArr = [...obj];
    const index = typeof first === 'number' ? first : parseInt(first, 10);
    if (!Number.isNaN(index) && index >= 0) {
      newArr[index] = rest.length === 0 ? value : setIn(obj[index], rest, value);
    }
    return newArr;
  }

  if (isPlainObject(obj)) {
    const key = String(first);
    return {
      ...obj,
      [key]: rest.length === 0 ? value : setIn(obj[key], rest, value),
    };
  }

  return obj;
}

export function deleteIn(obj: JsonValue, pathParts: JsonPath): JsonValue {
  if (pathParts.length === 0) return obj;

  const [first, ...rest] = pathParts;

  if (Array.isArray(obj)) {
    const index = typeof first === 'number' ? first : parseInt(first, 10);
    if (Number.isNaN(index) || index < 0 || index >= obj.length) return obj;
    if (rest.length === 0) {
      return obj.filter((_, i) => i !== index);
    }
    const newArr = [...obj];
    newArr[index] = deleteIn(obj[index], rest);
    return newArr;
  }

  if (isPlainObject(obj)) {
    const key = String(first);
    if (!(key in obj)) return obj;
    if (rest.length === 0) {
      const next: JsonObject = {};
      for (const [k, v] of Object.entries(obj)) {
        if (k !== key) next[k] = v;
      }
      return next;
    }
    return {
      ...obj,
      [key]: deleteIn(obj[key], rest),
    };
  }

  return obj;
}

export function renameKeyIn(
  obj: JsonValue,
  parentPath: JsonPath,
  oldKey: string,
  newKey: string
): JsonValue {
  if (oldKey === newKey) return obj;
  const target = getIn(obj, parentPath);
  if (!isPlainObject(target)) return obj;
  if (!(oldKey in target) || newKey in target) return obj;

  const renamed: JsonObject = {};
  for (const [k, v] of Object.entries(target)) {
    renamed[k === oldKey ? newKey : k] = v;
  }
  return setIn(obj, parentPath, renamed);
}

export function duplicateIn(obj: JsonValue, pathParts: JsonPath): JsonValue {
  if (pathParts.length === 0) return obj;
  const parentPath = pathParts.slice(0, -1);
  const lastSeg = pathParts[pathParts.length - 1];
  const parent = getIn(obj, parentPath);

  if (Array.isArray(parent) && typeof lastSeg === 'number') {
    const next = [...parent];
    next.splice(lastSeg + 1, 0, cloneJsonValue(parent[lastSeg]));
    return setIn(obj, parentPath, next);
  }

  if (isPlainObject(parent) && typeof lastSeg === 'string') {
    let copyKey = `${lastSeg}_copy`;
    let suffix = 2;
    while (copyKey in parent) {
      copyKey = `${lastSeg}_copy${suffix}`;
      suffix++;
    }
    const next: JsonObject = {};
    for (const [k, v] of Object.entries(parent)) {
      next[k] = v;
      if (k === lastSeg) {
        next[copyKey] = cloneJsonValue(v);
      }
    }
    return setIn(obj, parentPath, next);
  }

  return obj;
}

export function moveArrayItemIn(
  obj: JsonValue,
  arrayPath: JsonPath,
  fromIndex: number,
  toIndex: number
): JsonValue {
  const target = getIn(obj, arrayPath);
  if (!Array.isArray(target)) return obj;
  if (
    fromIndex < 0 ||
    fromIndex >= target.length ||
    toIndex < 0 ||
    toIndex >= target.length ||
    fromIndex === toIndex
  ) {
    return obj;
  }
  const next = [...target];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return setIn(obj, arrayPath, next);
}

/**
 * Reparent a node from sourcePath into targetParentPath (an Object or Array).
 * Prevents cycles (cannot move a node into itself or its own descendant).
 */
export function moveNodeIn(
  root: JsonValue,
  sourcePath: JsonPath,
  targetParentPath: JsonPath,
  preferredKey?: string
): { nextRoot: JsonValue; newPath: JsonPath } | null {
  if (sourcePath.length === 0) return null;
  if (isDescendantOrSamePath(sourcePath, targetParentPath)) return null;

  const sourceParentPath = sourcePath.slice(0, -1);
  if (pathsEqual(sourceParentPath, targetParentPath)) return null;

  const sourceValue = getIn(root, sourcePath);
  const targetParent = getIn(root, targetParentPath);
  if (sourceValue === undefined || targetParent === undefined) return null;
  if (!isPlainObject(targetParent) && !Array.isArray(targetParent)) return null;

  const cloned = cloneJsonValue(sourceValue);
  const lastSeg = sourcePath[sourcePath.length - 1];

  // Adjust targetParentPath if source is an array sibling earlier than targetParentPath
  const adjustedTargetPath: JsonPath = [...targetParentPath];
  if (
    sourceParentPath.length < targetParentPath.length &&
    pathsEqual(sourceParentPath, targetParentPath.slice(0, sourceParentPath.length)) &&
    typeof lastSeg === 'number'
  ) {
    const targetSegAtSourceDepth = adjustedTargetPath[sourceParentPath.length];
    if (typeof targetSegAtSourceDepth === 'number' && targetSegAtSourceDepth > lastSeg) {
      adjustedTargetPath[sourceParentPath.length] = targetSegAtSourceDepth - 1;
    }
  }

  const withoutSource = deleteIn(root, sourcePath);
  const refreshedTarget = getIn(withoutSource, adjustedTargetPath);

  if (Array.isArray(refreshedTarget)) {
    const nextArray = [...refreshedTarget, cloned];
    const nextRoot = setIn(withoutSource, adjustedTargetPath, nextArray);
    return { nextRoot, newPath: [...adjustedTargetPath, nextArray.length - 1] };
  }

  if (isPlainObject(refreshedTarget)) {
    const baseKey =
      preferredKey ?? (typeof lastSeg === 'string' ? lastSeg : `item_${lastSeg}`);
    let finalKey = baseKey;
    let counter = 2;
    while (finalKey in refreshedTarget) {
      finalKey = `${baseKey}_${counter}`;
      counter++;
    }
    const nextObj: JsonObject = { ...refreshedTarget, [finalKey]: cloned };
    const nextRoot = setIn(withoutSource, adjustedTargetPath, nextObj);
    return { nextRoot, newPath: [...adjustedTargetPath, finalKey] };
  }

  return null;
}

export function sortObjectKeys(value: JsonValue): JsonValue {
  if (Array.isArray(value)) {
    return value.map(sortObjectKeys);
  }
  if (isPlainObject(value)) {
    const sorted: JsonObject = {};
    for (const key of Object.keys(value).sort()) {
      sorted[key] = sortObjectKeys(value[key]);
    }
    return sorted;
  }
  return value;
}

/**
 * Recursively convert LosslessNumber values to JS primitives (number if safe, string if unsafe)
 * for serializers like YAML/TOML that do not understand LosslessNumber instances.
 */
export function toPlainJsValue(value: JsonValue): unknown {
  if (isLosslessNumber(value)) {
    const str = value.toString();
    if (isSafeNumber(value)) {
      return Number(str);
    }
    // Keep exact representation as number if finite float, otherwise string
    const num = Number(str);
    return Number.isFinite(num) && String(num) === str ? num : str;
  }
  if (Array.isArray(value)) {
    return value.map(toPlainJsValue);
  }
  if (isPlainObject(value)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = toPlainJsValue(v);
    }
    return out;
  }
  return value;
}

/**
 * Recursively convert native JS numbers (from YAML/TOML parsers) into LosslessNumber
 * so all internal tooling behaves uniformly.
 */
export function fromPlainJsValue(value: unknown): JsonValue {
  if (value === null || value === undefined) return null;
  if (isLosslessNumber(value)) return value;
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return String(value);
    return new LosslessNumber(String(value));
  }
  if (typeof value === 'bigint') {
    return new LosslessNumber(value.toString());
  }
  if (typeof value === 'boolean' || typeof value === 'string') return value;
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(fromPlainJsValue);
  if (typeof value === 'object') {
    const out: JsonObject = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = fromPlainJsValue(v);
      }
    }
    return out;
  }
  return String(value);
}

/**
 * Check if a number or LosslessNumber can be safely represented as a JS IEEE-754 number
 * without silent precision loss.
 */
export function isSafeNumber(value: string | number | LosslessNumber): boolean {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return false;
    if (Number.isInteger(value)) return Number.isSafeInteger(value);
    return true;
  }

  const strValue = value.toString().trim();
  if (!strValue) return false;

  try {
    const num = Number(strValue);
    if (!Number.isFinite(num)) return false;

    const hasDecimalOrExp = /[eE.]/.test(strValue);
    if (!hasDecimalOrExp) {
      // Allow -0 as safe, otherwise require safe integer and exact round-trip
      if (strValue === '-0') return true;
      return Number.isSafeInteger(num) && String(num) === strValue;
    }

    // Separate significand from exponent and count significant digits (ignoring leading/trailing zeros)
    const [mantissaPart] = strValue.split(/[eE]/);
    const unsignedMantissa = mantissaPart.replace(/^[+-]/, '');
    const rawDigits = unsignedMantissa.replace('.', '');
    const significantDigits = rawDigits.replace(/^0+/, '').replace(/0+$/, '');

    // IEEE-754 double holds ~15 significant decimal digits reliably
    if (significantDigits.length > 15) return false;

    return true;
  } catch {
    return false;
  }
}

/**
 * Single-pass search index: returns a Set of serialized paths that match the query
 * OR have a descendant that matches the query.
 */
export function computeMatchingPathSet(root: JsonValue | undefined, query: string): Set<string> | null {
  const normalized = query.trim().toLowerCase();
  if (!normalized || root === undefined) return null;

  const matched = new Set<string>();

  function visit(val: JsonValue, path: JsonPath, keyName?: string): boolean {
    const pathStr = formatJsonPath(path).toLowerCase();
    let selfMatches = pathStr.includes(normalized);
    if (!selfMatches && keyName !== undefined && keyName.toLowerCase().includes(normalized)) {
      selfMatches = true;
    }

    if (!selfMatches) {
      if (val === null && 'null'.includes(normalized)) selfMatches = true;
      else if (typeof val === 'boolean' && val.toString().includes(normalized)) selfMatches = true;
      else if (typeof val === 'string' && val.toLowerCase().includes(normalized)) selfMatches = true;
      else if (isNumericValue(val) && val.toString().includes(normalized)) selfMatches = true;
    }

    let childMatches = false;
    if (Array.isArray(val)) {
      for (let i = 0; i < val.length; i++) {
        if (visit(val[i], [...path, i])) {
          childMatches = true;
        }
      }
    } else if (isPlainObject(val)) {
      for (const [k, v] of Object.entries(val)) {
        if (visit(v, [...path, k], k)) {
          childMatches = true;
        }
      }
    }

    if (selfMatches || childMatches) {
      matched.add(serializePath(path));
      return true;
    }
    return false;
  }

  visit(root, []);
  return matched;
}

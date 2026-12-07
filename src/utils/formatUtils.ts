import { load as loadYaml, dump as dumpYaml } from 'js-yaml';
import { parse as parseToml, stringify as stringifyToml } from 'smol-toml';
import {
  parse as parseJsonc,
  printParseErrorCode,
  type ParseError,
} from 'jsonc-parser';
import type { ConfigFormat, JsonValue } from '../types/json';
import {
  fromPlainJsValue,
  isPlainObject,
  parseJson,
  stringifyJson,
  toPlainJsValue,
} from './jsonUtils';

export interface ParseConfigResult {
  data: JsonValue | undefined;
  isValid: boolean;
  error: string | null;
}

export function detectFormatFromFilename(filename: string): ConfigFormat {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.jsonc') || lower === 'tsconfig.json' || lower.endsWith('/tsconfig.json')) {
    return 'jsonc';
  }
  if (lower.endsWith('.yaml') || lower.endsWith('.yml')) {
    return 'yaml';
  }
  if (lower.endsWith('.toml')) {
    return 'toml';
  }
  return 'json';
}

export function getExtensionForFormat(format: ConfigFormat): string {
  switch (format) {
    case 'json':
      return '.json';
    case 'jsonc':
      return '.jsonc';
    case 'yaml':
      return '.yaml';
    case 'toml':
      return '.toml';
  }
}

export function replaceFileExtension(filename: string, format: ConfigFormat): string {
  const ext = getExtensionForFormat(format);
  if (/\.(jsonc?|ya?ml|toml)$/i.test(filename)) {
    return filename.replace(/\.(jsonc?|ya?ml|toml)$/i, ext);
  }
  return `${filename}${ext}`;
}

export function parseConfig(text: string, format: ConfigFormat): ParseConfigResult {
  if (!text.trim()) {
    return { data: undefined, isValid: false, error: 'Document is empty' };
  }

  switch (format) {
    case 'json':
      return parseJson(text);

    case 'jsonc': {
      const errors: ParseError[] = [];
      const parsed = parseJsonc(text, errors, {
        allowTrailingComma: true,
        disallowComments: false,
      });
      if (errors.length > 0) {
        const first = errors[0];
        const pos = getLineColFromOffset(text, first.offset);
        return {
          data: undefined,
          isValid: false,
          error: `${printParseErrorCode(first.error)} at line ${pos.line}, column ${pos.col}`,
        };
      }
      // Try lossless parse if there are no comments/trailing commas so big ints stay lossless
      const losslessAttempt = parseJson(text);
      if (losslessAttempt.isValid) {
        return losslessAttempt;
      }
      return {
        data: fromPlainJsValue(parsed),
        isValid: true,
        error: null,
      };
    }

    case 'yaml': {
      try {
        const parsed = loadYaml(text);
        if (parsed === undefined) {
          return { data: null, isValid: true, error: null };
        }
        return { data: fromPlainJsValue(parsed), isValid: true, error: null };
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Invalid YAML';
        return { data: undefined, isValid: false, error: message };
      }
    }

    case 'toml': {
      try {
        const parsed = parseToml(text);
        return { data: fromPlainJsValue(parsed), isValid: true, error: null };
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Invalid TOML';
        return { data: undefined, isValid: false, error: message };
      }
    }
  }
}

export function stringifyConfig(
  data: JsonValue | undefined,
  format: ConfigFormat,
  space = 2
): string {
  if (data === undefined) return '';

  switch (format) {
    case 'json':
    case 'jsonc':
      return stringifyJson(data, space);

    case 'yaml': {
      const plain = toPlainJsValue(data);
      return dumpYaml(plain, { indent: space, lineWidth: 120, noRefs: true });
    }

    case 'toml': {
      if (!isPlainObject(data)) {
        throw new Error('TOML root document must be a key-value table (Object).');
      }
      const plain = stripNullsForToml(toPlainJsValue(data) as Record<string, unknown>);
      return stringifyToml(plain);
    }
  }
}

function stripNullsForToml(obj: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(obj)) {
    if (val === null || val === undefined) continue;
    if (Array.isArray(val)) {
      result[key] = val.filter((item) => item !== null && item !== undefined);
    } else if (typeof val === 'object' && !(val instanceof Date)) {
      result[key] = stripNullsForToml(val as Record<string, unknown>);
    } else {
      result[key] = val;
    }
  }
  return result;
}

function getLineColFromOffset(text: string, offset: number): { line: number; col: number } {
  const slice = text.slice(0, offset);
  const lines = slice.split('\n');
  return {
    line: lines.length,
    col: lines[lines.length - 1].length + 1,
  };
}

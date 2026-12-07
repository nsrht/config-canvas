import { describe, it, expect } from 'vitest';
import {
  computeMatchingPathSet,
  convertValueToType,
  deleteIn,
  duplicateIn,
  formatJsonPath,
  isSafeNumber,
  moveArrayItemIn,
  moveNodeIn,
  parseJson,
  renameKeyIn,
  serializePath,
} from '../utils/jsonUtils';
import type { JsonObject } from '../types/json';

describe('jsonUtils', () => {
  describe('isSafeNumber', () => {
    it('detects safe integers and standard decimals', () => {
      const { data } = parseJson('{"a": 123, "b": -42.5, "c": 0.000000000000001}');
      const obj = data as JsonObject;
      expect(isSafeNumber(obj.a as string)).toBe(true);
      expect(isSafeNumber(obj.b as string)).toBe(true);
      expect(isSafeNumber(obj.c as string)).toBe(true);
      expect(isSafeNumber(1.5)).toBe(true);
      expect(isSafeNumber(-0)).toBe(true);
    });

    it('detects unsafe large integers and long decimals', () => {
      const { data } = parseJson('{"a": 9007199254740995, "b": 1.234567890123456789}');
      const obj = data as JsonObject;
      expect(isSafeNumber(obj.a as string)).toBe(false);
      expect(isSafeNumber(obj.b as string)).toBe(false);
    });
  });

  describe('immutable path mutations with special keys', () => {
    it('deletes, renames, and duplicates dotted and empty keys safely', () => {
      const original: JsonObject = {
        'a.b': { 'nested[0]': 'ok', '': 'empty' },
        keep: true,
      };

      const renamed = renameKeyIn(original, [], 'a.b', 'x.y') as JsonObject;
      expect('a.b' in renamed).toBe(false);
      expect((renamed['x.y'] as JsonObject)['nested[0]']).toBe('ok');

      const deleted = deleteIn(original, ['a.b', '']) as JsonObject;
      expect('' in (deleted['a.b'] as JsonObject)).toBe(false);
      expect((deleted['a.b'] as JsonObject)['nested[0]']).toBe('ok');

      const duped = duplicateIn(original, ['a.b']) as JsonObject;
      expect(duped['a.b_copy']).toEqual(original['a.b']);
      expect(duped['a.b_copy']).not.toBe(original['a.b']);
    });

    it('reorders array items immutably', () => {
      const root: JsonObject = { items: ['a', 'b', 'c'] };
      const moved = moveArrayItemIn(root, ['items'], 0, 2) as JsonObject;
      expect(moved.items).toEqual(['b', 'c', 'a']);
      expect(root.items).toEqual(['a', 'b', 'c']);
    });

    it('reparents nodes via moveNodeIn and prevents cycles', () => {
      const root: JsonObject = {
        a: { child: { x: 1 } },
        b: { existing: true },
      };

      // Valid reparenting: move a.child into b
      const moved = moveNodeIn(root, ['a', 'child'], ['b']);
      expect(moved).not.toBeNull();
      const next = moved!.nextRoot as JsonObject;
      expect('child' in (next.a as JsonObject)).toBe(false);
      expect((next.b as JsonObject).child).toEqual({ x: 1 });

      // Cycle attempt: moving a into a.child must be rejected
      expect(moveNodeIn(root, ['a'], ['a', 'child'])).toBeNull();
      // Self-move rejected
      expect(moveNodeIn(root, ['a'], ['a'])).toBeNull();
    });

    it('formats readable JSONPaths for special keys and array indices', () => {
      expect(formatJsonPath([])).toBe('$');
      expect(formatJsonPath(['server', 'a.b', 0, ''])).toBe('$.server["a.b"][0][""]');
    });

    it('converts values between types predictably', () => {
      expect(String(convertValueToType('42', 'number'))).toBe('42');
      expect(convertValueToType('true', 'boolean')).toBe(true);
      expect(convertValueToType('hello', 'null')).toBeNull();
      expect(convertValueToType(true, 'object')).toEqual({});
      expect(convertValueToType(null, 'array')).toEqual([]);
    });
  });

  describe('computeMatchingPathSet', () => {
    it('indexes matching nodes and their ancestors in a single pass', () => {
      const root: JsonObject = {
        server: { port: 8080, host: 'localhost' },
        tags: ['alpha', 'beta'],
      };
      const matches = computeMatchingPathSet(root, 'beta');
      expect(matches).not.toBeNull();
      expect(matches!.has(serializePath([]))).toBe(true);
      expect(matches!.has(serializePath(['tags']))).toBe(true);
      expect(matches!.has(serializePath(['tags', 1]))).toBe(true);
      expect(matches!.has(serializePath(['tags', 0]))).toBe(false);
      expect(matches!.has(serializePath(['server']))).toBe(false);
    });
  });
});

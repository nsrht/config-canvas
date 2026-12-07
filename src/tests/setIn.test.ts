import { describe, it, expect } from 'vitest';
import { setIn } from '../utils/jsonUtils';
import { LosslessNumber } from 'lossless-json';
import type { JsonObject } from '../types/json';

describe('setIn', () => {
  it('updates nested objects immutably', () => {
    const original: JsonObject = { a: { b: 1, c: 2 }, d: 3 };
    const updated = setIn(original, ['a', 'b'], 10) as JsonObject;

    expect((updated.a as JsonObject).b).toBe(10);
    expect((updated.a as JsonObject).c).toBe(2);
    expect((original.a as JsonObject).b).toBe(1);
    expect(updated).not.toBe(original);
    expect(updated.a).not.toBe(original.a);
  });

  it('updates arrays immutably with numeric or string indices', () => {
    const original: JsonObject = { arr: [1, 2, { id: 3 }] };
    const updated = setIn(original, ['arr', 1], 20) as JsonObject;

    expect((updated.arr as number[])[1]).toBe(20);
    expect((original.arr as number[])[1]).toBe(2);
    expect(updated.arr).not.toBe(original.arr);
  });

  it('updates keys containing dots, brackets, and empty strings accurately', () => {
    const original: JsonObject = { 'compiler.options': { 'a[0]': 'old', '': 'empty' } };
    const updated = setIn(original, ['compiler.options', 'a[0]'], 'new') as JsonObject;
    expect((updated['compiler.options'] as JsonObject)['a[0]']).toBe('new');

    const updatedEmpty = setIn(updated, ['compiler.options', ''], 'filled') as JsonObject;
    expect((updatedEmpty['compiler.options'] as JsonObject)['']).toBe('filled');
  });

  it('handles empty path (replacing root)', () => {
    const original: JsonObject = { a: 1 };
    const updated = setIn(original, [], { b: 2 });
    expect(updated).toEqual({ b: 2 });
  });

  it('does not iterate into LosslessNumber', () => {
    const num = new LosslessNumber('123');
    const original: JsonObject = { n: num };
    const updated = setIn(original, ['n'], new LosslessNumber('456')) as JsonObject;
    expect((updated.n as LosslessNumber).toString()).toBe('456');
  });
});

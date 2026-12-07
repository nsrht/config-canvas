import { describe, it, expect } from 'vitest';
import { computeLineDiff, computeStructuralDiff } from '../utils/diffUtils';
import { buildConfigGraph } from '../utils/graphUtils';
import { parseJson, serializePath } from '../utils/jsonUtils';

describe('diffUtils', () => {
  it('ignoreFormatting normalizes JSON whitespace without corrupting string spaces', () => {
    const orig = '{"msg":"hello world","n":1}';
    const curr = '{\n  "msg": "helloworld",\n  "n": 1\n}';

    const rows = computeLineDiff(orig, curr, 'json', {
      ignoreFormatting: true,
      sortKeys: false,
    });
    // Must detect that "hello world" !== "helloworld"
    expect(rows.some((r) => r.type === 'removed' && r.content.includes('hello world'))).toBe(true);
    expect(rows.some((r) => r.type === 'added' && r.content.includes('helloworld'))).toBe(true);
  });

  it('ignoreFormatting + sortKeys treats reordered identical objects as unchanged', () => {
    const orig = '{"b":2,"a":1}';
    const curr = '{\n  "a": 1,\n  "b": 2\n}';

    const rows = computeLineDiff(orig, curr, 'json', {
      ignoreFormatting: true,
      sortKeys: true,
    });
    expect(rows.every((r) => r.type === 'context')).toBe(true);
  });

  it('computes semantic structural diff items', () => {
    const { data: a } = parseJson('{"server":{"port":8080,"old":true},"tags":["a"]}');
    const { data: b } = parseJson('{"server":{"port":3000,"ssl":true},"tags":["a","b"]}');

    const diff = computeStructuralDiff(a, b);
    expect(diff).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: 'changed', pathLabel: '$.server.port' }),
        expect.objectContaining({ kind: 'removed', pathLabel: '$.server.old' }),
        expect.objectContaining({ kind: 'added', pathLabel: '$.server.ssl' }),
        expect.objectContaining({ kind: 'added', pathLabel: '$.tags[1]' }),
      ])
    );
  });
});

describe('graphUtils', () => {
  it('builds container nodes and edges for nested objects and arrays', () => {
    const { data } = parseJson(
      '{"app":"demo","server":{"port":8080},"features":["auth","logs"]}'
    );
    const { nodes, edges } = buildConfigGraph(data, {
      collapsedIds: new Set(),
      matchingPaths: null,
    });

    // Root + server + features = 3 nodes
    expect(nodes).toHaveLength(3);
    expect(edges).toHaveLength(2);

    const rootNode = nodes.find((n) => n.id === serializePath([]));
    expect(rootNode?.data.scalarEntries).toHaveLength(1);
    expect(rootNode?.data.scalarEntries[0].key).toBe('app');
    expect(rootNode?.data.childLinks).toHaveLength(2);
  });

  it('hides descendant nodes when a parent node is collapsed', () => {
    const { data } = parseJson('{"a":{"nested":{"deep":1}}}');
    const collapsed = new Set([serializePath(['a'])]);
    const { nodes, edges } = buildConfigGraph(data, {
      collapsedIds: collapsed,
      matchingPaths: null,
    });

    // Root and 'a' visible; 'a.nested' hidden because 'a' is collapsed
    expect(nodes).toHaveLength(2);
    expect(edges).toHaveLength(1);
  });
});

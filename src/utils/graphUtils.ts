import dagre from '@dagrejs/dagre';
import { MarkerType, type Edge, type Node } from '@xyflow/react';
import type { JsonPath, JsonValue } from '../types/json';
import {
  formatJsonPath,
  isPlainObject,
  serializePath,
} from './jsonUtils';

export interface ScalarEntryItem {
  key: string | number;
  path: JsonPath;
  value: JsonValue;
}

export interface ChildLinkItem {
  key: string | number;
  childPath: JsonPath;
  targetId: string;
  childKind: 'object' | 'array';
  childCount: number;
}

export interface ConfigNodeData extends Record<string, unknown> {
  nodeId: string;
  path: JsonPath;
  pathLabel: string;
  title: string;
  kind: 'object' | 'array' | 'primitive';
  isRoot: boolean;
  scalarEntries: ScalarEntryItem[];
  childLinks: ChildLinkItem[];
  primitiveValue?: JsonValue;
  isCollapsed: boolean;
  isHighlighted: boolean;
  totalEntries: number;
}

export type ConfigFlowNode = Node<ConfigNodeData, 'configNode'>;

const NODE_WIDTH = 300;
const BASE_NODE_HEIGHT = 86;
const ROW_HEIGHT = 34;

export function estimateNodeHeight(data: ConfigNodeData): number {
  if (data.kind === 'primitive') return 110;
  const rows = data.scalarEntries.length + data.childLinks.length;
  return BASE_NODE_HEIGHT + Math.max(1, rows) * ROW_HEIGHT;
}

export function buildConfigGraph(
  root: JsonValue | undefined,
  options: {
    collapsedIds: Set<string>;
    matchingPaths: Set<string> | null;
    manualPositions?: Map<string, { x: number; y: number }>;
  }
): { nodes: ConfigFlowNode[]; edges: Edge[] } {
  if (root === undefined) {
    return { nodes: [], edges: [] };
  }

  const rawNodes: ConfigFlowNode[] = [];
  const edges: Edge[] = [];

  function visitContainer(
    value: JsonValue,
    path: JsonPath,
    title: string
  ): void {
    const nodeId = serializePath(path);
    const isRoot = path.length === 0;
    const isCollapsed = options.collapsedIds.has(nodeId);
    const isHighlighted = Boolean(
      options.matchingPaths && options.matchingPaths.has(nodeId)
    );

    if (!isPlainObject(value) && !Array.isArray(value)) {
      rawNodes.push({
        id: nodeId,
        type: 'configNode',
        position: { x: 0, y: 0 },
        data: {
          nodeId,
          path,
          pathLabel: formatJsonPath(path),
          title,
          kind: 'primitive',
          isRoot,
          scalarEntries: [],
          childLinks: [],
          primitiveValue: value,
          isCollapsed: false,
          isHighlighted,
          totalEntries: 1,
        },
      });
      return;
    }

    const kind: 'object' | 'array' = Array.isArray(value) ? 'array' : 'object';
    const entries: [string | number, JsonValue][] = Array.isArray(value)
      ? value.map((v, i) => [i, v])
      : Object.entries(value);

    const scalarEntries: ScalarEntryItem[] = [];
    const childLinks: ChildLinkItem[] = [];

    for (const [key, childVal] of entries) {
      const childPath: JsonPath = [...path, key];
      if (isPlainObject(childVal) || Array.isArray(childVal)) {
        const targetId = serializePath(childPath);
        const childKind: 'object' | 'array' = Array.isArray(childVal) ? 'array' : 'object';
        const childCount = Array.isArray(childVal)
          ? childVal.length
          : Object.keys(childVal).length;

        childLinks.push({
          key,
          childPath,
          targetId,
          childKind,
          childCount,
        });

        if (!isCollapsed) {
          const childTitle = typeof key === 'number' ? `[${key}]` : key === '' ? '""' : key;
          visitContainer(childVal, childPath, childTitle);

          const edgeHighlighted = Boolean(
            options.matchingPaths && options.matchingPaths.has(targetId)
          );

          edges.push({
            id: `e:${nodeId}->${targetId}`,
            source: nodeId,
            sourceHandle: `link:${String(key)}`,
            target: targetId,
            targetHandle: 'in',
            type: 'default',
            animated: edgeHighlighted,
            style: {
              stroke: edgeHighlighted
                ? '#3b82f6'
                : childKind === 'array'
                  ? '#10b981'
                  : '#6366f1',
              strokeWidth: edgeHighlighted ? 2.5 : 1.75,
            },
            markerEnd: {
              type: MarkerType.ArrowClosed,
              width: 16,
              height: 16,
              color: edgeHighlighted
                ? '#3b82f6'
                : childKind === 'array'
                  ? '#10b981'
                  : '#6366f1',
            },
          });
        }
      } else {
        scalarEntries.push({ key, path: childPath, value: childVal });
      }
    }

    rawNodes.push({
      id: nodeId,
      type: 'configNode',
      position: { x: 0, y: 0 },
      data: {
        nodeId,
        path,
        pathLabel: formatJsonPath(path),
        title,
        kind,
        isRoot,
        scalarEntries,
        childLinks,
        isCollapsed,
        isHighlighted,
        totalEntries: entries.length,
      },
    });
  }

  visitContainer(root, [], 'Root');

  const laidOutNodes = applyDagreLayout(rawNodes, edges, options.manualPositions);
  return { nodes: laidOutNodes, edges };
}

export function applyDagreLayout(
  nodes: ConfigFlowNode[],
  edges: Edge[],
  manualPositions?: Map<string, { x: number; y: number }>
): ConfigFlowNode[] {
  const graph = new dagre.graphlib.Graph();
  graph.setDefaultEdgeLabel(() => ({}));
  graph.setGraph({
    rankdir: 'LR',
    nodesep: 38,
    ranksep: 92,
    marginx: 24,
    marginy: 24,
  });

  for (const node of nodes) {
    graph.setNode(node.id, {
      width: NODE_WIDTH,
      height: estimateNodeHeight(node.data),
    });
  }

  for (const edge of edges) {
    graph.setEdge(edge.source, edge.target);
  }

  dagre.layout(graph);

  return nodes.map((node) => {
    const manual = manualPositions?.get(node.id);
    if (manual) {
      return { ...node, position: manual };
    }
    const pos = graph.node(node.id);
    const height = estimateNodeHeight(node.data);
    return {
      ...node,
      position: {
        x: Math.round(pos.x - NODE_WIDTH / 2),
        y: Math.round(pos.y - height / 2),
      },
    };
  });
}

export function collectContainerNodeIds(root: JsonValue | undefined): string[] {
  const ids: string[] = [];
  if (root === undefined) return ids;

  function walk(val: JsonValue, path: JsonPath): void {
    if (Array.isArray(val)) {
      if (path.length > 0) ids.push(serializePath(path));
      val.forEach((item, i) => walk(item, [...path, i]));
    } else if (isPlainObject(val)) {
      if (path.length > 0) ids.push(serializePath(path));
      for (const [k, v] of Object.entries(val)) {
        walk(v, [...path, k]);
      }
    }
  }

  walk(root, []);
  return ids;
}

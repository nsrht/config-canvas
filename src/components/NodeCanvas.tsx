import React, {
  createContext,
  memo,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Background,
  BackgroundVariant,
  Controls,
  Handle,
  MiniMap,
  NodeChangeset,
  Panel,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  useUpdateNodeInternals,
  type Connection,
  type Edge,
  type NodeProps,
  type NodeTypes,
  type OnNodesChange,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  Braces,
  Brackets,
  ChevronDown,
  ChevronRight,
  LayoutGrid,
  Map as MapIcon,
  Minimize2,
  Maximize2,
  Plus,
  Trash2,
  GripVertical,
} from 'lucide-react';
import { LosslessNumber } from 'lossless-json';
import type {
  JsonNodeType,
  JsonPath,
  JsonSchema,
  JsonValue,
} from '../types/json';
import { cn } from '../utils/cn';
import {
  convertValueToType,
  createDefaultValueForType,
  getIn,
  getNodeType,
  inferArrayItemTemplate,
  isDescendantOrSamePath,
  isNumericValue,
  isPlainObject,
  isSafeNumber,
  moveNodeIn,
  serializePath,
  setIn,
} from '../utils/jsonUtils';
import {
  buildConfigGraph,
  collectContainerNodeIds,
  type ConfigFlowNode,
} from '../utils/graphUtils';
import { resolveSchemaForPath } from '../utils/schemaUtils';

export interface NodeCanvasProps {
  data: JsonValue | undefined;
  isValid: boolean;
  isDarkTheme: boolean;
  matchingPaths: Set<string> | null;
  rootSchema: JsonSchema | null;
  onChangeValue: (path: JsonPath, newValue: JsonValue) => void;
  onDeleteNode: (path: JsonPath) => void;
  onReplaceRoot: (nextRoot: JsonValue) => void;
  onNotify?: (message: string) => void;
}

interface CanvasActions {
  onChangeValue: (path: JsonPath, newValue: JsonValue) => void;
  onDeleteNode: (path: JsonPath) => void;
  onAddChildToNode: (parentPath: JsonPath, kind: 'object' | 'array', keyName: string, type: JsonNodeType) => void;
  onToggleCollapse: (nodeId: string) => void;
  rootSchema: JsonSchema | null;
}

const CanvasActionsContext = createContext<CanvasActions | null>(null);

const TYPE_OPTIONS: { value: JsonNodeType; label: string }[] = [
  { value: 'string', label: 'str' },
  { value: 'number', label: 'num' },
  { value: 'boolean', label: 'bool' },
  { value: 'null', label: 'null' },
  { value: 'object', label: '{}' },
  { value: 'array', label: '[]' },
];

function NodeScalarInput({
  path,
  value,
  rootSchema,
  onChangeValue,
}: {
  path: JsonPath;
  value: JsonValue;
  rootSchema: JsonSchema | null;
  onChangeValue: (path: JsonPath, next: JsonValue) => void;
}) {
  const schema = resolveSchemaForPath(rootSchema, path);
  const [numDraft, setNumDraft] = useState(() =>
    isNumericValue(value) ? value.toString() : ''
  );
  const [focused, setFocused] = useState(false);

  if (value === null) {
    return (
      <span className="px-1.5 py-0.5 text-[11px] font-mono rounded bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-300">
        null
      </span>
    );
  }

  if (typeof value === 'boolean') {
    return (
      <button
        type="button"
        onClick={() => onChangeValue(path, !value)}
        className={cn(
          'nodrag nopan px-2 py-0.5 text-[11px] font-mono rounded-full border transition-colors',
          value
            ? 'bg-blue-600 text-white border-blue-600'
            : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 border-gray-300 dark:border-gray-600'
        )}
      >
        {value ? 'true' : 'false'}
      </button>
    );
  }

  if (typeof value === 'string') {
    const enumOpts =
      schema?.enum && schema.enum.every((item) => typeof item === 'string')
        ? (schema.enum as string[])
        : null;

    if (enumOpts) {
      return (
        <select
          value={value}
          onChange={(e) => onChangeValue(path, e.target.value)}
          className="nodrag nopan w-full px-1.5 py-0.5 text-xs bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded outline-none focus:ring-1 focus:ring-blue-500"
        >
          {!enumOpts.includes(value) && <option value={value}>{value}</option>}
          {enumOpts.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      );
    }

    return (
      <input
        type="text"
        value={value}
        onChange={(e) => onChangeValue(path, e.target.value)}
        className="nodrag nopan w-full px-1.5 py-0.5 text-xs bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded outline-none focus:ring-1 focus:ring-blue-500"
      />
    );
  }

  if (isNumericValue(value)) {
    const safe = isSafeNumber(value);
    const extStr = value.toString();
    return (
      <input
        type="text"
        inputMode="decimal"
        value={focused ? numDraft : extStr}
        readOnly={!safe}
        title={safe ? undefined : 'High-precision number (edit in Form or Code view)'}
        onFocus={() => {
          setNumDraft(extStr);
          setFocused(true);
        }}
        onBlur={() => {
          setFocused(false);
          setNumDraft(extStr);
        }}
        onChange={(e) => {
          const next = e.target.value;
          setNumDraft(next);
          if (!next.trim()) return;
          try {
            onChangeValue(path, new LosslessNumber(next.trim()));
          } catch {
            // Wait for valid intermediate input
          }
        }}
        className={cn(
          'nodrag nopan w-full px-1.5 py-0.5 text-xs font-mono border rounded outline-none',
          safe
            ? 'bg-white dark:bg-gray-900 border-gray-300 dark:border-gray-600 focus:ring-1 focus:ring-blue-500'
            : 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-200 cursor-not-allowed'
        )}
      />
    );
  }

  return null;
}

const ConfigNodeCard = memo(function ConfigNodeCard({
  data,
  selected,
}: NodeProps<ConfigFlowNode>) {
  const actions = useContext(CanvasActionsContext);
  const [isAdding, setIsAdding] = useState(false);
  const [newKey, setNewKey] = useState('');
  const [newType, setNewType] = useState<JsonNodeType>('string');

  if (!actions) return null;

  const headerStyle = data.isRoot
    ? 'bg-indigo-600 text-white'
    : data.kind === 'array'
      ? 'bg-emerald-600 text-white'
      : 'bg-blue-600 text-white';

  const handleConfirmAdd = () => {
    actions.onAddChildToNode(
      data.path,
      data.kind === 'array' ? 'array' : 'object',
      newKey,
      newType
    );
    setNewKey('');
    setNewType('string');
    setIsAdding(false);
  };

  return (
    <div
      className={cn(
        'w-[300px] rounded-xl bg-white dark:bg-gray-800 border shadow-md transition-shadow text-gray-900 dark:text-gray-100',
        selected
          ? 'border-blue-500 ring-2 ring-blue-500/40 shadow-lg'
          : data.isHighlighted
            ? 'border-amber-400 ring-2 ring-amber-400/50'
            : 'border-gray-200 dark:border-gray-700'
      )}
    >
      {/* Left target handle for incoming parent connection (reparenting supported) */}
      {!data.isRoot && (
        <Handle
          id="in"
          type="target"
          position={Position.Left}
          className="!bg-indigo-500 !border-white dark:!border-gray-800"
          style={{ top: 20 }}
        />
      )}

      {/* Card Header */}
      <div
        className={cn(
          'flex items-center justify-between gap-2 px-3 py-2 rounded-t-[11px] cursor-grab active:cursor-grabbing relative',
          headerStyle
        )}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          {data.kind === 'array' ? (
            <Brackets size={14} className="shrink-0 opacity-90" />
          ) : (
            <Braces size={14} className="shrink-0 opacity-90" />
          )}
          <span className="font-semibold text-xs truncate" title={data.pathLabel}>
            {data.title}
          </span>
          <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-white/20 font-mono shrink-0">
            {data.totalEntries}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {data.childLinks.length > 0 && (
            <button
              type="button"
              onClick={() => actions.onToggleCollapse(data.nodeId)}
              className="nodrag nopan p-0.5 rounded hover:bg-white/20"
              title={data.isCollapsed ? 'Expand connected branches' : 'Collapse connected branches'}
              aria-label={data.isCollapsed ? 'Expand branch' : 'Collapse branch'}
            >
              {data.isCollapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
            </button>
          )}
          {!data.isRoot && (
            <button
              type="button"
              onClick={() => actions.onDeleteNode(data.path)}
              className="nodrag nopan p-0.5 rounded hover:bg-red-500/80"
              title="Delete node"
              aria-label={`Delete node ${data.title}`}
            >
              <Trash2 size={13} />
            </button>
          )}
        </div>

        {/* Container-level output handle: drag from here to any other node's left handle to reparent it here */}
        {data.kind !== 'primitive' && (
          <Handle
            id="out"
            type="source"
            position={Position.Right}
            title="Drag to another node's input port to move it inside this container"
            className="!bg-white !border-indigo-700"
            style={{ top: 20 }}
          />
        )}
      </div>

      {/* Card Body */}
      <div className="p-2.5 space-y-1.5 text-xs">
        {data.kind === 'primitive' && data.primitiveValue !== undefined && (
          <div className="flex items-center gap-1.5">
            <NodeScalarInput
              path={data.path}
              value={data.primitiveValue}
              rootSchema={actions.rootSchema}
              onChangeValue={actions.onChangeValue}
            />
            <select
              value={getNodeType(data.primitiveValue)}
              onChange={(e) =>
                actions.onChangeValue(
                  data.path,
                  convertValueToType(
                    data.primitiveValue as JsonValue,
                    e.target.value as JsonNodeType
                  )
                )
              }
              className="nodrag nopan text-[10px] px-1 py-0.5 rounded border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700"
            >
              {TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Inline Editable Scalar Properties */}
        {data.scalarEntries.map((entry) => (
          <div
            key={String(entry.key)}
            className="flex items-center gap-1.5 group/row py-0.5"
          >
            <span
              className="font-mono text-[11px] text-gray-600 dark:text-gray-300 truncate w-[84px] shrink-0"
              title={String(entry.key)}
            >
              {typeof entry.key === 'number' ? `[${entry.key}]` : entry.key || '""'}
            </span>
            <div className="flex-1 min-w-0">
              <NodeScalarInput
                path={entry.path}
                value={entry.value}
                rootSchema={actions.rootSchema}
                onChangeValue={actions.onChangeValue}
              />
            </div>
            <select
              value={getNodeType(entry.value)}
              onChange={(e) =>
                actions.onChangeValue(
                  entry.path,
                  convertValueToType(entry.value, e.target.value as JsonNodeType)
                )
              }
              aria-label={`Change type of ${String(entry.key)}`}
              className="nodrag nopan text-[10px] px-1 py-0.5 rounded border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-600 dark:text-gray-300 shrink-0"
            >
              {TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => actions.onDeleteNode(entry.path)}
              className="nodrag nopan p-0.5 text-gray-400 hover:text-red-500 rounded shrink-0"
              title="Delete field"
              aria-label={`Delete ${String(entry.key)}`}
            >
              <Trash2 size={12} />
            </button>
          </div>
        ))}

        {/* Nested Object / Array Link Rows with Individual Source Handles */}
        {data.childLinks.map((link) => (
          <div
            key={`link-${String(link.key)}`}
            className="relative flex items-center justify-between px-2 py-1 rounded-md bg-gray-50 dark:bg-gray-900/70 border border-gray-200 dark:border-gray-700"
          >
            <div className="flex items-center gap-1.5 min-w-0">
              {link.childKind === 'array' ? (
                <Brackets size={12} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
              ) : (
                <Braces size={12} className="text-blue-600 dark:text-blue-400 shrink-0" />
              )}
              <span className="font-mono text-[11px] font-medium truncate">
                {typeof link.key === 'number' ? `[${link.key}]` : link.key || '""'}
              </span>
            </div>
            <span className="text-[10px] font-mono text-gray-500 dark:text-gray-400 pr-2">
              {link.childKind === 'array'
                ? `[${link.childCount}]`
                : `{${link.childCount}}`}
            </span>
            <Handle
              id={`link:${String(link.key)}`}
              type="source"
              position={Position.Right}
              className={cn(
                '!border-white dark:!border-gray-800',
                link.childKind === 'array' ? '!bg-emerald-500' : '!bg-indigo-500'
              )}
              style={{ right: -6 }}
            />
          </div>
        ))}

        {data.kind !== 'primitive' && data.totalEntries === 0 && (
          <div className="text-[11px] italic text-gray-400 dark:text-gray-500 py-1 text-center">
            Empty {data.kind}
          </div>
        )}

        {/* Inline Add Child Control */}
        {data.kind !== 'primitive' && (
          <div className="pt-1 border-t border-gray-100 dark:border-gray-700/70">
            {isAdding ? (
              <div className="nodrag nopan flex items-center gap-1">
                {data.kind === 'object' && (
                  <input
                    type="text"
                    value={newKey}
                    onChange={(e) => setNewKey(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleConfirmAdd();
                      if (e.key === 'Escape') setIsAdding(false);
                    }}
                    placeholder="key..."
                    autoFocus
                    className="flex-1 min-w-0 px-1.5 py-0.5 text-xs bg-white dark:bg-gray-900 border border-blue-400 rounded outline-none"
                  />
                )}
                <select
                  value={newType}
                  onChange={(e) => setNewType(e.target.value as JsonNodeType)}
                  className="text-[10px] px-1 py-0.5 rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900"
                >
                  {TYPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleConfirmAdd}
                  className="px-1.5 py-0.5 text-[10px] font-medium bg-blue-600 text-white rounded hover:bg-blue-700"
                >
                  Add
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setIsAdding(true)}
                className="nodrag nopan w-full flex items-center justify-center gap-1 py-1 text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded transition-colors"
              >
                <Plus size={12} /> {data.kind === 'array' ? 'Add Item' : 'Add Field'}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
});

const NODE_TYPES_MAP: NodeTypes = {
  configNode: ConfigNodeCard,
};

function NodeCanvasInner({
  data,
  isValid,
  isDarkTheme,
  matchingPaths,
  rootSchema,
  onChangeValue,
  onDeleteNode,
  onReplaceRoot,
  onNotify,
}: NodeCanvasProps) {
  const { screenToFlowPosition, fitView } = useReactFlow();
  const updateNodeInternals = useUpdateNodeInternals();
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(() => new Set());
  const [showMiniMap, setShowMiniMap] = useState(true);
  const [layoutVersion, setLayoutVersion] = useState(0);

  const selectedNodeIdRef = useRef<string>('[]');
  const manualPositionsRef = useRef<Map<string, { x: number; y: number }>>(new Map());

  const { nodes: layoutNodes, edges: computedEdges } = useMemo(
    () =>
      buildConfigGraph(data, {
        collapsedIds,
        matchingPaths,
      }),
    [data, collapsedIds, matchingPaths]
  );

  const [nodes, setNodes] = useState<ConfigFlowNode[]>(() =>
    layoutNodes.map((n) => ({
      ...n,
      selected: n.id === '[]',
    }))
  );

  const prevSyncRef = useRef({ layoutNodes, layoutVersion });

  useEffect(() => {
    if (
      prevSyncRef.current.layoutNodes === layoutNodes &&
      prevSyncRef.current.layoutVersion === layoutVersion
    ) {
      return;
    }
    prevSyncRef.current = { layoutNodes, layoutVersion };

    const handleChangedIds: string[] = [];
    setNodes((prevNodes) => {
      const prevById = new Map(prevNodes.map((n) => [n.id, n]));
      return layoutNodes.map((next) => {
        const prev = prevById.get(next.id);
        const manualPos = manualPositionsRef.current.get(next.id);
        const position = manualPos ?? next.position;

        if (!prev) {
          return {
            ...next,
            position,
            selected: next.id === selectedNodeIdRef.current,
          };
        }

        const prevLinks = prev.data.childLinks
          .map((l) => `${String(l.key)}:${l.childKind}`)
          .join('|');
        const nextLinks = next.data.childLinks
          .map((l) => `${String(l.key)}:${l.childKind}`)
          .join('|');
        if (prevLinks !== nextLinks) {
          handleChangedIds.push(next.id);
        }

        return {
          ...next,
          position,
          measured: prev.measured,
          selected: prev.selected,
          dragging: prev.dragging,
        };
      });
    });

    if (handleChangedIds.length > 0) {
      requestAnimationFrame(() => {
        updateNodeInternals(handleChangedIds);
      });
    }
  }, [layoutNodes, layoutVersion, updateNodeInternals]);

  const handleNodesChange: OnNodesChange<ConfigFlowNode> = useCallback((changes) => {
    const filteredChanges = new NodeChangeset<ConfigFlowNode>();
    for (const ch of changes) {
      // Canvas nodes reflect JSON structure; ignore keyboard/internal removals
      if (ch.type === 'remove') continue;
      if (ch.type === 'position' && ch.position) {
        manualPositionsRef.current.set(ch.id, ch.position);
      } else if (ch.type === 'select' && ch.selected) {
        selectedNodeIdRef.current = ch.id;
      }
      filteredChanges.add(ch);
    }
    if (filteredChanges.isEmpty()) return;
    setNodes((prev) => filteredChanges.applyTo(prev));
  }, []);

  const handleToggleCollapse = useCallback((nodeId: string) => {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(nodeId)) next.delete(nodeId);
      else next.add(nodeId);
      return next;
    });
  }, []);

  const handleAddChildToNode = useCallback(
    (
      parentPath: JsonPath,
      kind: 'object' | 'array',
      rawKey: string,
      type: JsonNodeType
    ) => {
      if (data === undefined) return;
      const parentVal = getIn(data, parentPath);
      if (kind === 'array' && Array.isArray(parentVal)) {
        const nextItem =
          type === 'string' && parentVal.length > 0
            ? inferArrayItemTemplate(parentVal)
            : createDefaultValueForType(type);
        onChangeValue(parentPath, [...parentVal, nextItem]);
        return;
      }
      if (kind === 'object' && isPlainObject(parentVal)) {
        const trimmed = rawKey.trim() || `field_${Object.keys(parentVal).length + 1}`;
        let finalKey = trimmed;
        let suffix = 2;
        while (finalKey in parentVal) {
          finalKey = `${trimmed}_${suffix}`;
          suffix++;
        }
        onChangeValue(parentPath, {
          ...parentVal,
          [finalKey]: createDefaultValueForType(type),
        });
      }
    },
    [data, onChangeValue]
  );

  const actions = useMemo<CanvasActions>(
    () => ({
      onChangeValue,
      onDeleteNode,
      onAddChildToNode: handleAddChildToNode,
      onToggleCollapse: handleToggleCollapse,
      rootSchema,
    }),
    [onChangeValue, onDeleteNode, handleAddChildToNode, handleToggleCollapse, rootSchema]
  );

  const resolveSelectedContainerPath = useCallback((): JsonPath => {
    if (data === undefined) return [];
    const found =
      nodes.find((n) => n.selected) ??
      nodes.find((n) => n.id === selectedNodeIdRef.current);
    if (found && found.data.kind !== 'primitive') {
      return found.data.path;
    }
    return [];
  }, [data, nodes]);

  const spawnNode = useCallback(
    (kind: 'object' | 'array', dropPosition?: { x: number; y: number }) => {
      if (data === undefined || !isValid) return;
      const parentPath = resolveSelectedContainerPath();
      const parent = getIn(data, parentPath);
      const nextVal = kind === 'object' ? {} : [];

      if (Array.isArray(parent)) {
        const newIndex = parent.length;
        const newPath: JsonPath = [...parentPath, newIndex];
        if (dropPosition) {
          manualPositionsRef.current.set(serializePath(newPath), dropPosition);
        }
        onChangeValue(parentPath, [...parent, nextVal]);
        onNotify?.(`Added new ${kind} node to ${parentPath.length === 0 ? 'Root' : String(parentPath[parentPath.length - 1])}`);
        return;
      }

      if (isPlainObject(parent)) {
        const base = kind === 'object' ? 'group' : 'list';
        let key = base;
        let idx = 1;
        while (key in parent) {
          key = `${base}_${idx}`;
          idx++;
        }
        const newPath: JsonPath = [...parentPath, key];
        if (dropPosition) {
          manualPositionsRef.current.set(serializePath(newPath), dropPosition);
        }
        onChangeValue(parentPath, { ...parent, [key]: nextVal });
        onNotify?.(`Added "${key}" (${kind}) node`);
        return;
      }

      // Root was primitive: upgrade root to container
      onReplaceRoot(setIn(data, [], nextVal));
    },
    [data, isValid, resolveSelectedContainerPath, onChangeValue, onReplaceRoot, onNotify]
  );

  const isValidConnection = useCallback(
    (connection: Edge | Connection): boolean => {
      if (!connection.source || !connection.target) return false;
      if (connection.source === connection.target) return false;

      const sourceNode = nodes.find((n) => n.id === connection.source);
      const targetNode = nodes.find((n) => n.id === connection.target);
      if (!sourceNode || !targetNode) return false;
      if (sourceNode.data.kind === 'primitive' || targetNode.data.isRoot) return false;

      // Prevent cycles: cannot connect a parent to an ancestor of itself
      if (isDescendantOrSamePath(targetNode.data.path, sourceNode.data.path)) {
        return false;
      }
      return true;
    },
    [nodes]
  );

  const handleConnect = useCallback(
    (connection: Connection) => {
      if (!data || !isValid || !connection.source || !connection.target) return;
      const sourceNode = nodes.find((n) => n.id === connection.source);
      const targetNode = nodes.find((n) => n.id === connection.target);
      if (!sourceNode || !targetNode) return;

      const moved = moveNodeIn(data, targetNode.data.path, sourceNode.data.path);
      if (moved) {
        manualPositionsRef.current.delete(targetNode.id);
        onReplaceRoot(moved.nextRoot);
        onNotify?.(`Moved "${targetNode.data.title}" into "${sourceNode.data.title}"`);
      }
    },
    [data, isValid, nodes, onReplaceRoot, onNotify]
  );

  const handleDragOver = useCallback((event: React.DragEvent) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  const handleDrop = useCallback(
    (event: React.DragEvent) => {
      const nodeKind = event.dataTransfer.getData('application/x-config-canvas-node');
      if (nodeKind !== 'object' && nodeKind !== 'array') return;
      event.preventDefault();
      event.stopPropagation();

      const position = screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      });
      spawnNode(nodeKind, position);
    },
    [screenToFlowPosition, spawnNode]
  );

  const handleAutoLayout = useCallback(() => {
    manualPositionsRef.current.clear();
    setLayoutVersion((v) => v + 1);
    setTimeout(() => {
      void fitView({ padding: 0.2, duration: 250 });
    }, 30);
  }, [fitView]);

  const handleCollapseAll = useCallback(() => {
    setCollapsedIds(new Set(collectContainerNodeIds(data)));
  }, [data]);

  const handleExpandAll = useCallback(() => {
    setCollapsedIds(new Set());
  }, []);

  // Auto-focus first matched node when searching (not on drag/selection updates)
  useEffect(() => {
    if (!matchingPaths || matchingPaths.size === 0) return;
    const matchedNode = layoutNodes.find((n) => n.data.isHighlighted && !n.data.isRoot);
    if (matchedNode) {
      void fitView({ nodes: [{ id: matchedNode.id }], padding: 0.4, duration: 250 });
    }
  }, [matchingPaths, fitView, layoutNodes]);

  return (
    <CanvasActionsContext.Provider value={actions}>
      <div
        className="w-full h-full relative bg-gray-50 dark:bg-gray-900"
        onDragOver={handleDragOver}
        onDrop={handleDrop}
      >
        <ReactFlow
          nodes={nodes}
          edges={computedEdges}
          nodeTypes={NODE_TYPES_MAP}
          onNodesChange={handleNodesChange}
          onConnect={handleConnect}
          isValidConnection={isValidConnection}
          deleteKeyCode={null}
          fitView
          fitViewOptions={{ padding: 0.2 }}
          minZoom={0.2}
          maxZoom={1.75}
          onlyRenderVisibleElements
          proOptions={{ hideAttribution: true }}
        >
          <Background
            variant={BackgroundVariant.Dots}
            gap={18}
            size={1}
            color={isDarkTheme ? '#374151' : '#d1d5db'}
          />
          <Controls position="bottom-left" />
          {showMiniMap && (
            <MiniMap
              position="bottom-right"
              pannable
              zoomable
              nodeColor={(n) => {
                const d = n.data as ConfigFlowNode['data'];
                if (d.isRoot) return '#4f46e5';
                return d.kind === 'array' ? '#10b981' : '#3b82f6';
              }}
            />
          )}

          {/* Top-Left Drag-and-Drop Node Palette */}
          <Panel position="top-left">
            <div className="flex flex-wrap items-center gap-1.5 bg-white/95 dark:bg-gray-800/95 backdrop-blur border border-gray-200 dark:border-gray-700 rounded-lg shadow-sm p-1.5">
              <span className="text-[11px] font-medium text-gray-500 dark:text-gray-400 px-1.5">
                Drag / Click:
              </span>
              <button
                type="button"
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData('application/x-config-canvas-node', 'object');
                  e.dataTransfer.effectAllowed = 'move';
                }}
                onClick={() => spawnNode('object')}
                className="flex items-center gap-1 px-2 py-1 text-xs font-medium rounded bg-blue-50 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 hover:bg-blue-100 dark:hover:bg-blue-900/60 cursor-grab active:cursor-grabbing"
                title="Drag onto canvas or click to add an Object node"
              >
                <GripVertical size={11} className="opacity-60" />
                <Braces size={12} /> Object
              </button>
              <button
                type="button"
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData('application/x-config-canvas-node', 'array');
                  e.dataTransfer.effectAllowed = 'move';
                }}
                onClick={() => spawnNode('array')}
                className="flex items-center gap-1 px-2 py-1 text-xs font-medium rounded bg-emerald-50 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 cursor-grab active:cursor-grabbing"
                title="Drag onto canvas or click to add an Array node"
              >
                <GripVertical size={11} className="opacity-60" />
                <Brackets size={12} /> Array
              </button>
            </div>
          </Panel>

          {/* Top-Right Canvas Tools */}
          <Panel position="top-right">
            <div className="flex items-center gap-1 bg-white/95 dark:bg-gray-800/95 backdrop-blur border border-gray-200 dark:border-gray-700 rounded-lg shadow-sm p-1">
              <button
                type="button"
                onClick={handleAutoLayout}
                className="flex items-center gap-1 px-2 py-1 text-xs font-medium rounded hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200"
                title="Auto-arrange all nodes"
              >
                <LayoutGrid size={13} /> Layout
              </button>
              <button
                type="button"
                onClick={handleExpandAll}
                className="p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200"
                title="Expand all branches"
                aria-label="Expand all branches"
              >
                <Maximize2 size={13} />
              </button>
              <button
                type="button"
                onClick={handleCollapseAll}
                className="p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200"
                title="Collapse child branches"
                aria-label="Collapse child branches"
              >
                <Minimize2 size={13} />
              </button>
              <button
                type="button"
                onClick={() => setShowMiniMap((prev) => !prev)}
                className={cn(
                  'p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-700',
                  showMiniMap
                    ? 'text-blue-600 dark:text-blue-400'
                    : 'text-gray-500 dark:text-gray-400'
                )}
                title="Toggle minimap"
                aria-label="Toggle minimap"
              >
                <MapIcon size={13} />
              </button>
            </div>
          </Panel>

          {/* Subtle Bottom-Center Tip */}
          <Panel position="bottom-center">
            <div className="hidden sm:block text-[11px] px-2.5 py-1 rounded-full bg-white/90 dark:bg-gray-800/90 border border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400 shadow-xs">
              Tip: Drag from a card&apos;s right header port to another card&apos;s left port to reparent it
            </div>
          </Panel>
        </ReactFlow>
      </div>
    </CanvasActionsContext.Provider>
  );
}

export function NodeCanvas(props: NodeCanvasProps) {
  return (
    <ReactFlowProvider>
      <NodeCanvasInner {...props} />
    </ReactFlowProvider>
  );
}

export default NodeCanvas;

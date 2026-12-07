import React, { memo, useCallback, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Trash2,
  Plus,
  ArrowUp,
  ArrowDown,
  Copy,
  Pencil,
  Check,
  X,
  Link2,
  AlertCircle,
  Lock,
  Unlock,
  Info,
} from 'lucide-react';
import { LosslessNumber } from 'lossless-json';
import type {
  JsonArray,
  JsonNodeType,
  JsonObject,
  JsonPath,
  JsonSchema,
  JsonValue,
} from '../types/json';
import { cn } from '../utils/cn';
import {
  convertValueToType,
  createDefaultValueForType,
  formatJsonPath,
  getNodeType,
  inferArrayItemTemplate,
  isNumericValue,
  isPlainObject,
  isSafeNumber,
  serializePath,
} from '../utils/jsonUtils';
import { resolveSchemaForPath, validateValueWithSchema } from '../utils/schemaUtils';

export interface ExpandCommand {
  version: number;
  expanded: boolean;
}

export interface FormNodeProps {
  name?: string;
  path: JsonPath;
  value: JsonValue;
  onChange: (path: JsonPath, newValue: JsonValue) => void;
  onDelete?: (path: JsonPath) => void;
  onRenameKey?: (parentPath: JsonPath, oldKey: string, newKey: string) => void;
  onDuplicate?: (path: JsonPath) => void;
  onMoveArrayItem?: (arrayPath: JsonPath, fromIndex: number, toIndex: number) => void;
  onCopyPath?: (jsonPath: string) => void;
  isRoot?: boolean;
  matchingPaths?: Set<string> | null;
  expandCommand?: ExpandCommand;
  rootSchema?: JsonSchema | null;
}

const NODE_TYPES: { value: JsonNodeType; label: string }[] = [
  { value: 'string', label: 'String' },
  { value: 'number', label: 'Number' },
  { value: 'boolean', label: 'Boolean' },
  { value: 'null', label: 'Null' },
  { value: 'object', label: 'Object' },
  { value: 'array', label: 'Array' },
];

export const FormNode = memo(function FormNode({
  name,
  path,
  value,
  onChange,
  onDelete,
  onRenameKey,
  onDuplicate,
  onMoveArrayItem,
  onCopyPath,
  isRoot = false,
  matchingPaths = null,
  expandCommand,
  rootSchema = null,
}: FormNodeProps) {
  const currentExpandVersion = expandCommand?.version ?? 0;
  const defaultExpanded = expandCommand?.expanded ?? true;
  const [localExpand, setLocalExpand] = useState<{ version: number; expanded: boolean }>({
    version: currentExpandVersion,
    expanded: defaultExpanded,
  });

  const isExpanded =
    localExpand.version === currentExpandVersion ? localExpand.expanded : defaultExpanded;

  const setIsExpanded = useCallback(
    (updater: React.SetStateAction<boolean>) => {
      setLocalExpand((prev) => {
        const base =
          prev.version === currentExpandVersion ? prev.expanded : defaultExpanded;
        const next = typeof updater === 'function' ? updater(base) : updater;
        return { version: currentExpandVersion, expanded: next };
      });
    },
    [currentExpandVersion, defaultExpanded]
  );

  const pathKey = serializePath(path);
  const isVisible = !matchingPaths || matchingPaths.has(pathKey);
  const nodeSchema = useMemo(
    () => resolveSchemaForPath(rootSchema, path),
    [rootSchema, path]
  );
  const validationErrors = useMemo(
    () => validateValueWithSchema(value, nodeSchema),
    [value, nodeSchema]
  );

  if (!isVisible && !isRoot) {
    return null;
  }

  const nodeType = getNodeType(value);
  const handleTypeChange = (nextType: JsonNodeType) => {
    onChange(path, convertValueToType(value, nextType));
  };

  if (Array.isArray(value)) {
    return (
      <ArrayNode
        name={name}
        path={path}
        value={value}
        onChange={onChange}
        onDelete={onDelete}
        onRenameKey={onRenameKey}
        onDuplicate={onDuplicate}
        onMoveArrayItem={onMoveArrayItem}
        onCopyPath={onCopyPath}
        onTypeChange={handleTypeChange}
        isExpanded={matchingPaths ? true : isExpanded}
        setIsExpanded={setIsExpanded}
        isRoot={isRoot}
        matchingPaths={matchingPaths}
        expandCommand={expandCommand}
        rootSchema={rootSchema}
        nodeSchema={nodeSchema}
        validationErrors={validationErrors}
      />
    );
  }

  if (isPlainObject(value)) {
    return (
      <ObjectNode
        name={name}
        path={path}
        value={value}
        onChange={onChange}
        onDelete={onDelete}
        onRenameKey={onRenameKey}
        onDuplicate={onDuplicate}
        onMoveArrayItem={onMoveArrayItem}
        onCopyPath={onCopyPath}
        onTypeChange={handleTypeChange}
        isExpanded={matchingPaths ? true : isExpanded}
        setIsExpanded={setIsExpanded}
        isRoot={isRoot}
        matchingPaths={matchingPaths}
        expandCommand={expandCommand}
        rootSchema={rootSchema}
        nodeSchema={nodeSchema}
        validationErrors={validationErrors}
      />
    );
  }

  if (value === null) {
    return (
      <ScalarFieldRow
        name={name}
        path={path}
        nodeType={nodeType}
        onTypeChange={handleTypeChange}
        onDelete={onDelete}
        onRenameKey={onRenameKey}
        onDuplicate={onDuplicate}
        onCopyPath={onCopyPath}
        isRoot={isRoot}
        nodeSchema={nodeSchema}
        validationErrors={validationErrors}
      >
        <span className="inline-flex items-center px-2.5 py-1 text-xs font-mono bg-gray-100 dark:bg-gray-700/80 text-gray-500 dark:text-gray-300 rounded">
          null
        </span>
      </ScalarFieldRow>
    );
  }

  if (typeof value === 'boolean') {
    return (
      <ScalarFieldRow
        name={name}
        path={path}
        nodeType={nodeType}
        onTypeChange={handleTypeChange}
        onDelete={onDelete}
        onRenameKey={onRenameKey}
        onDuplicate={onDuplicate}
        onCopyPath={onCopyPath}
        isRoot={isRoot}
        nodeSchema={nodeSchema}
        validationErrors={validationErrors}
      >
        <label className="relative inline-flex items-center cursor-pointer select-none">
          <input
            type="checkbox"
            className="sr-only peer"
            checked={value}
            onChange={(e) => onChange(path, e.target.checked)}
            aria-label={name ? `${name} boolean value` : 'Boolean value'}
          />
          <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-blue-400 dark:peer-focus:ring-blue-700 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all dark:border-gray-600 peer-checked:bg-blue-600" />
          <span className="ml-2.5 text-sm font-mono text-gray-800 dark:text-gray-200">
            {value ? 'true' : 'false'}
          </span>
        </label>
      </ScalarFieldRow>
    );
  }

  if (typeof value === 'string') {
    const enumOptions =
      nodeSchema?.enum && nodeSchema.enum.every((opt) => typeof opt === 'string')
        ? (nodeSchema.enum as string[])
        : null;

    return (
      <ScalarFieldRow
        name={name}
        path={path}
        nodeType={nodeType}
        onTypeChange={handleTypeChange}
        onDelete={onDelete}
        onRenameKey={onRenameKey}
        onDuplicate={onDuplicate}
        onCopyPath={onCopyPath}
        isRoot={isRoot}
        nodeSchema={nodeSchema}
        validationErrors={validationErrors}
      >
        {enumOptions ? (
          <select
            value={value}
            onChange={(e) => onChange(path, e.target.value)}
            aria-label={name ? `${name} value` : 'String enum value'}
            className="w-full px-2.5 py-1 text-sm bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded focus:ring-2 focus:ring-blue-500 outline-none"
          >
            {!enumOptions.includes(value) && <option value={value}>{value} (current)</option>}
            {enumOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        ) : (
          <input
            type="text"
            value={value}
            onChange={(e) => onChange(path, e.target.value)}
            aria-label={name ? `${name} value` : 'String value'}
            className="w-full px-2.5 py-1 text-sm bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded focus:ring-2 focus:ring-blue-500 outline-none"
          />
        )}
      </ScalarFieldRow>
    );
  }

  if (isNumericValue(value)) {
    return (
      <ScalarFieldRow
        name={name}
        path={path}
        nodeType={nodeType}
        onTypeChange={handleTypeChange}
        onDelete={onDelete}
        onRenameKey={onRenameKey}
        onDuplicate={onDuplicate}
        onCopyPath={onCopyPath}
        isRoot={isRoot}
        nodeSchema={nodeSchema}
        validationErrors={validationErrors}
      >
        <NumberInput
          name={name}
          value={value}
          onCommit={(nextNum) => onChange(path, nextNum)}
        />
      </ScalarFieldRow>
    );
  }

  return (
    <div className="text-xs text-red-500">
      Unsupported value at {formatJsonPath(path)}
    </div>
  );
});

interface NumberInputProps {
  name?: string;
  value: number | LosslessNumber;
  onCommit: (next: LosslessNumber) => void;
}

function NumberInput({ name, value, onCommit }: NumberInputProps) {
  const externalStr = value.toString();
  const safe = isSafeNumber(value);
  const [draft, setDraft] = useState(externalStr);
  const [isFocused, setIsFocused] = useState(false);
  const [precisionUnlocked, setPrecisionUnlocked] = useState(false);
  const [invalidDraft, setInvalidDraft] = useState(false);

  // Sync external updates (undo/redo/code edits) when input is not actively mid-edit
  const displayedValue = isFocused ? draft : externalStr;
  const isLocked = !safe && !precisionUnlocked && !isFocused;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    setDraft(raw);

    const trimmed = raw.trim();
    if (!trimmed) {
      setInvalidDraft(true);
      return;
    }

    try {
      const parsed = new LosslessNumber(trimmed);
      setInvalidDraft(false);
      onCommit(parsed);
    } catch {
      // Allow intermediate typing states like "-", "10.", "1e", "1e-"
      setInvalidDraft(true);
    }
  };

  const handleFocus = () => {
    setDraft(externalStr);
    setInvalidDraft(false);
    setIsFocused(true);
  };

  const handleBlur = () => {
    setIsFocused(false);
    setInvalidDraft(false);
    setDraft(externalStr);
  };

  return (
    <div className="flex flex-col gap-1 w-full">
      <div className="flex items-center gap-1.5">
        <input
          type="text"
          inputMode="decimal"
          value={displayedValue}
          onChange={handleChange}
          onFocus={handleFocus}
          onBlur={handleBlur}
          readOnly={isLocked}
          aria-label={name ? `${name} number value` : 'Number value'}
          className={cn(
            'w-full px-2.5 py-1 text-sm font-mono bg-white dark:bg-gray-800 border rounded outline-none transition-colors',
            isLocked
              ? 'border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 cursor-not-allowed'
              : invalidDraft
                ? 'border-red-400 dark:border-red-600 focus:ring-2 focus:ring-red-400'
                : 'border-gray-300 dark:border-gray-600 focus:ring-2 focus:ring-blue-500'
          )}
        />
        {!safe && (
          <button
            type="button"
            onClick={() => setPrecisionUnlocked((prev) => !prev)}
            title={
              precisionUnlocked
                ? 'Lock high-precision number'
                : 'Unlock high-precision number for exact string-backed editing'
            }
            aria-label={
              precisionUnlocked ? 'Lock precision number' : 'Unlock precision number'
            }
            className="p-1.5 rounded border border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/40 shrink-0"
          >
            {precisionUnlocked ? <Unlock size={13} /> : <Lock size={13} />}
          </button>
        )}
      </div>
      {!safe && !precisionUnlocked && (
        <span className="text-xs text-amber-700 dark:text-amber-400">
          High-precision number (exceeds IEEE-754 safe precision). Unlock to edit safely.
        </span>
      )}
      {invalidDraft && isFocused && (
        <span className="text-xs text-red-500 dark:text-red-400">
          Enter a valid JSON number (e.g. -42, 3.14, 1e5).
        </span>
      )}
    </div>
  );
}

interface EditableKeyLabelProps {
  name: string;
  parentPath: JsonPath;
  onRenameKey?: (parentPath: JsonPath, oldKey: string, newKey: string) => void;
  description?: string;
}

function EditableKeyLabel({
  name,
  parentPath,
  onRenameKey,
  description,
}: EditableKeyLabelProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [draftKey, setDraftKey] = useState(name);

  const commit = () => {
    setIsEditing(false);
    if (draftKey !== name && onRenameKey) {
      onRenameKey(parentPath, name, draftKey);
    }
  };

  if (isEditing) {
    return (
      <div className="flex items-center gap-1">
        <input
          type="text"
          value={draftKey}
          onChange={(e) => setDraftKey(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commit();
            if (e.key === 'Escape') {
              setDraftKey(name);
              setIsEditing(false);
            }
          }}
          autoFocus
          aria-label="Rename field key"
          className="px-1.5 py-0.5 text-sm font-mono bg-white dark:bg-gray-800 border border-blue-500 rounded outline-none w-32"
        />
        <button
          type="button"
          onClick={commit}
          className="p-0.5 text-green-600 hover:bg-green-100 dark:hover:bg-green-900/30 rounded"
          title="Save key name"
          aria-label="Save key name"
        >
          <Check size={14} />
        </button>
        <button
          type="button"
          onClick={() => {
            setDraftKey(name);
            setIsEditing(false);
          }}
          className="p-0.5 text-gray-500 hover:bg-gray-200 dark:hover:bg-gray-700 rounded"
          title="Cancel rename"
          aria-label="Cancel rename"
        >
          <X size={14} />
        </button>
      </div>
    );
  }

  const displayName = name === '' ? '"" (empty key)' : name;

  return (
    <div className="flex items-center gap-1 min-w-0">
      <span
        className={cn(
          'font-medium text-sm truncate max-w-[180px]',
          name === ''
            ? 'italic text-gray-400 dark:text-gray-500'
            : 'text-gray-800 dark:text-gray-200'
        )}
        title={name}
      >
        {displayName}
      </span>
      {description && (
        <span
          className="text-gray-400 hover:text-blue-500 cursor-help shrink-0"
          title={description}
          aria-label={description}
        >
          <Info size={13} />
        </span>
      )}
      {onRenameKey && (
        <button
          type="button"
          onClick={() => {
            setDraftKey(name);
            setIsEditing(true);
          }}
          className="p-0.5 text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 transition-opacity rounded"
          title="Rename key"
          aria-label={`Rename ${displayName}`}
        >
          <Pencil size={12} />
        </button>
      )}
    </div>
  );
}

interface ScalarFieldRowProps {
  name?: string;
  path: JsonPath;
  nodeType: JsonNodeType;
  onTypeChange: (nextType: JsonNodeType) => void;
  onDelete?: (path: JsonPath) => void;
  onRenameKey?: (parentPath: JsonPath, oldKey: string, newKey: string) => void;
  onDuplicate?: (path: JsonPath) => void;
  onCopyPath?: (jsonPath: string) => void;
  isRoot?: boolean;
  nodeSchema?: JsonSchema;
  validationErrors: string[];
  children: React.ReactNode;
}

function ScalarFieldRow({
  name,
  path,
  nodeType,
  onTypeChange,
  onDelete,
  onRenameKey,
  onDuplicate,
  onCopyPath,
  isRoot,
  nodeSchema,
  validationErrors,
  children,
}: ScalarFieldRowProps) {
  const parentPath = path.slice(0, -1);

  return (
    <div className="py-1 group">
      <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
        {name !== undefined && (
          <div className="flex items-center gap-1 min-w-28 shrink-0">
            <EditableKeyLabel
              name={name}
              parentPath={parentPath}
              onRenameKey={onRenameKey}
              description={nodeSchema?.description}
            />
            <span className="text-gray-400 dark:text-gray-500 text-sm">:</span>
          </div>
        )}

        <div className="flex-1 min-w-[140px]">{children}</div>

        <div className="flex items-center gap-1 shrink-0">
          <select
            value={nodeType}
            onChange={(e) => onTypeChange(e.target.value as JsonNodeType)}
            aria-label={name ? `Change type of ${name}` : 'Change value type'}
            title="Change field type"
            className="text-xs px-1.5 py-1 rounded border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-600 dark:text-gray-300 outline-none focus:ring-1 focus:ring-blue-500"
          >
            {NODE_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>

          {onCopyPath && (
            <button
              type="button"
              onClick={() => onCopyPath(formatJsonPath(path))}
              className="p-1 text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-gray-100 dark:hover:bg-gray-700 rounded sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 transition-opacity"
              title={`Copy path: ${formatJsonPath(path)}`}
              aria-label={`Copy path ${formatJsonPath(path)}`}
            >
              <Link2 size={14} />
            </button>
          )}

          {!isRoot && onDuplicate && (
            <button
              type="button"
              onClick={() => onDuplicate(path)}
              className="p-1 text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-gray-100 dark:hover:bg-gray-700 rounded sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 transition-opacity"
              title="Duplicate field"
              aria-label="Duplicate field"
            >
              <Copy size={14} />
            </button>
          )}

          {!isRoot && onDelete && (
            <button
              type="button"
              onClick={() => onDelete(path)}
              className="p-1 text-red-500 hover:bg-red-100 dark:hover:bg-red-900/30 rounded sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 transition-opacity"
              title="Delete field"
              aria-label="Delete field"
            >
              <Trash2 size={14} />
            </button>
          )}
        </div>
      </div>

      {validationErrors.length > 0 && (
        <div className="mt-1 flex flex-col gap-0.5 pl-1">
          {validationErrors.map((err, idx) => (
            <span
              key={idx}
              className="inline-flex items-center gap-1 text-xs text-red-600 dark:text-red-400"
            >
              <AlertCircle size={12} className="shrink-0" />
              {err}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

interface ContainerCommonProps {
  name?: string;
  path: JsonPath;
  onChange: (path: JsonPath, newValue: JsonValue) => void;
  onDelete?: (path: JsonPath) => void;
  onRenameKey?: (parentPath: JsonPath, oldKey: string, newKey: string) => void;
  onDuplicate?: (path: JsonPath) => void;
  onMoveArrayItem?: (arrayPath: JsonPath, fromIndex: number, toIndex: number) => void;
  onCopyPath?: (jsonPath: string) => void;
  onTypeChange: (nextType: JsonNodeType) => void;
  isExpanded: boolean;
  setIsExpanded: React.Dispatch<React.SetStateAction<boolean>>;
  isRoot?: boolean;
  matchingPaths?: Set<string> | null;
  expandCommand?: ExpandCommand;
  rootSchema?: JsonSchema | null;
  nodeSchema?: JsonSchema;
  validationErrors: string[];
}

function ObjectNode({
  name,
  path,
  value,
  onChange,
  onDelete,
  onRenameKey,
  onDuplicate,
  onMoveArrayItem,
  onCopyPath,
  onTypeChange,
  isExpanded,
  setIsExpanded,
  isRoot,
  matchingPaths,
  expandCommand,
  rootSchema,
  nodeSchema,
  validationErrors,
}: ContainerCommonProps & { value: JsonObject }) {
  const keys = Object.keys(value);
  const parentPath = path.slice(0, -1);

  const [isAdding, setIsAdding] = useState(false);
  const [newKey, setNewKey] = useState('');
  const [newType, setNewType] = useState<JsonNodeType>('string');
  const [addError, setAddError] = useState<string | null>(null);

  const handleConfirmAdd = () => {
    if (newKey in value) {
      setAddError(`Key "${newKey}" already exists.`);
      return;
    }
    onChange(path, { ...value, [newKey]: createDefaultValueForType(newType) });
    setNewKey('');
    setNewType('string');
    setAddError(null);
    setIsAdding(false);
    setIsExpanded(true);
  };

  return (
    <div
      className={cn(
        'flex flex-col',
        !isRoot && 'pl-3 border-l-2 border-gray-200 dark:border-gray-700 my-1.5'
      )}
    >
      {!isRoot && (
        <div className="flex items-center gap-2 group py-1">
          <button
            type="button"
            onClick={() => setIsExpanded((prev) => !prev)}
            className="p-1 hover:bg-gray-200 dark:hover:bg-gray-700 rounded"
            aria-label={isExpanded ? 'Collapse object' : 'Expand object'}
          >
            {isExpanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
          </button>

          {name !== undefined ? (
            <EditableKeyLabel
              name={name}
              parentPath={parentPath}
              onRenameKey={onRenameKey}
              description={nodeSchema?.description}
            />
          ) : (
            <span className="font-mono text-xs text-gray-500">{'{...}'}</span>
          )}

          <span className="text-xs px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 font-mono">
            {keys.length} {keys.length === 1 ? 'key' : 'keys'}
          </span>

          <div className="ml-auto flex items-center gap-1">
            <select
              value="object"
              onChange={(e) => onTypeChange(e.target.value as JsonNodeType)}
              aria-label="Change object type"
              className="text-xs px-1.5 py-0.5 rounded border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-600 dark:text-gray-300 outline-none"
            >
              {NODE_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
            {onCopyPath && (
              <button
                type="button"
                onClick={() => onCopyPath(formatJsonPath(path))}
                className="p-1 text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-gray-100 dark:hover:bg-gray-700 rounded sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 transition-opacity"
                title={`Copy path: ${formatJsonPath(path)}`}
                aria-label={`Copy path ${formatJsonPath(path)}`}
              >
                <Link2 size={14} />
              </button>
            )}
            {onDuplicate && (
              <button
                type="button"
                onClick={() => onDuplicate(path)}
                className="p-1 text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-gray-100 dark:hover:bg-gray-700 rounded sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 transition-opacity"
                title="Duplicate object"
                aria-label="Duplicate object"
              >
                <Copy size={14} />
              </button>
            )}
            {onDelete && (
              <button
                type="button"
                onClick={() => onDelete(path)}
                className="p-1 text-red-500 hover:bg-red-100 dark:hover:bg-red-900/30 rounded sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 transition-opacity"
                title="Delete object"
                aria-label="Delete object"
              >
                <Trash2 size={14} />
              </button>
            )}
          </div>
        </div>
      )}

      {validationErrors.length > 0 && (
        <div className="mb-1 flex flex-col gap-0.5 pl-4">
          {validationErrors.map((err, idx) => (
            <span
              key={idx}
              className="inline-flex items-center gap-1 text-xs text-red-600 dark:text-red-400"
            >
              <AlertCircle size={12} className="shrink-0" />
              {err}
            </span>
          ))}
        </div>
      )}

      {isExpanded && (
        <div className={cn(isRoot ? '' : 'pl-4 mt-1')}>
          {keys.map((key) => {
            const childPath: JsonPath = [...path, key];
            return (
              <FormNode
                key={key}
                name={key}
                path={childPath}
                value={value[key]}
                onChange={onChange}
                onDelete={onDelete}
                onRenameKey={onRenameKey}
                onDuplicate={onDuplicate}
                onMoveArrayItem={onMoveArrayItem}
                onCopyPath={onCopyPath}
                matchingPaths={matchingPaths}
                expandCommand={expandCommand}
                rootSchema={rootSchema}
              />
            );
          })}

          {isAdding ? (
            <div className="mt-2 p-2 rounded-lg bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={newKey}
                  onChange={(e) => {
                    setNewKey(e.target.value);
                    setAddError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleConfirmAdd();
                    if (e.key === 'Escape') {
                      setIsAdding(false);
                      setAddError(null);
                    }
                  }}
                  placeholder="Field name..."
                  autoFocus
                  aria-label="New field name"
                  className="flex-1 min-w-[140px] px-2 py-1 text-sm bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded outline-none focus:ring-2 focus:ring-blue-500"
                />
                <select
                  value={newType}
                  onChange={(e) => setNewType(e.target.value as JsonNodeType)}
                  aria-label="New field type"
                  className="px-2 py-1 text-xs bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded outline-none"
                >
                  {NODE_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleConfirmAdd}
                  className="px-2.5 py-1 text-xs font-medium bg-blue-600 hover:bg-blue-700 text-white rounded"
                >
                  Add
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsAdding(false);
                    setAddError(null);
                  }}
                  className="px-2 py-1 text-xs text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 rounded"
                >
                  Cancel
                </button>
              </div>
              {addError && <p className="text-xs text-red-600 dark:text-red-400">{addError}</p>}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setIsAdding(true)}
              className="flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300 mt-2 py-1 px-2 rounded hover:bg-blue-50 dark:hover:bg-blue-900/20 w-fit"
            >
              <Plus size={14} /> Add Field
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function ArrayNode({
  name,
  path,
  value,
  onChange,
  onDelete,
  onRenameKey,
  onDuplicate,
  onMoveArrayItem,
  onCopyPath,
  onTypeChange,
  isExpanded,
  setIsExpanded,
  isRoot,
  matchingPaths,
  expandCommand,
  rootSchema,
  nodeSchema,
  validationErrors,
}: ContainerCommonProps & { value: JsonArray }) {
  const parentPath = path.slice(0, -1);
  const [addItemType, setAddItemType] = useState<JsonNodeType | 'auto'>('auto');

  const handleAddItem = () => {
    const nextItem =
      addItemType === 'auto'
        ? inferArrayItemTemplate(value)
        : createDefaultValueForType(addItemType);
    onChange(path, [...value, nextItem]);
    setIsExpanded(true);
  };

  return (
    <div
      className={cn(
        'flex flex-col',
        !isRoot && 'pl-3 border-l-2 border-emerald-200 dark:border-emerald-800/70 my-1.5'
      )}
    >
      {!isRoot && (
        <div className="flex items-center gap-2 group py-1">
          <button
            type="button"
            onClick={() => setIsExpanded((prev) => !prev)}
            className="p-1 hover:bg-gray-200 dark:hover:bg-gray-700 rounded"
            aria-label={isExpanded ? 'Collapse array' : 'Expand array'}
          >
            {isExpanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
          </button>

          {name !== undefined ? (
            <EditableKeyLabel
              name={name}
              parentPath={parentPath}
              onRenameKey={onRenameKey}
              description={nodeSchema?.description}
            />
          ) : (
            <span className="font-mono text-xs text-gray-500">{'[...]'}</span>
          )}

          <span className="text-xs px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 font-mono">
            {value.length} {value.length === 1 ? 'item' : 'items'}
          </span>

          <div className="ml-auto flex items-center gap-1">
            <select
              value="array"
              onChange={(e) => onTypeChange(e.target.value as JsonNodeType)}
              aria-label="Change array type"
              className="text-xs px-1.5 py-0.5 rounded border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-600 dark:text-gray-300 outline-none"
            >
              {NODE_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
            {onCopyPath && (
              <button
                type="button"
                onClick={() => onCopyPath(formatJsonPath(path))}
                className="p-1 text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-gray-100 dark:hover:bg-gray-700 rounded sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 transition-opacity"
                title={`Copy path: ${formatJsonPath(path)}`}
                aria-label={`Copy path ${formatJsonPath(path)}`}
              >
                <Link2 size={14} />
              </button>
            )}
            {onDuplicate && (
              <button
                type="button"
                onClick={() => onDuplicate(path)}
                className="p-1 text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-gray-100 dark:hover:bg-gray-700 rounded sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 transition-opacity"
                title="Duplicate array"
                aria-label="Duplicate array"
              >
                <Copy size={14} />
              </button>
            )}
            {onDelete && (
              <button
                type="button"
                onClick={() => onDelete(path)}
                className="p-1 text-red-500 hover:bg-red-100 dark:hover:bg-red-900/30 rounded sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 transition-opacity"
                title="Delete array"
                aria-label="Delete array"
              >
                <Trash2 size={14} />
              </button>
            )}
          </div>
        </div>
      )}

      {validationErrors.length > 0 && (
        <div className="mb-1 flex flex-col gap-0.5 pl-4">
          {validationErrors.map((err, idx) => (
            <span
              key={idx}
              className="inline-flex items-center gap-1 text-xs text-red-600 dark:text-red-400"
            >
              <AlertCircle size={12} className="shrink-0" />
              {err}
            </span>
          ))}
        </div>
      )}

      {isExpanded && (
        <div className={cn(isRoot ? '' : 'pl-4 mt-1')}>
          {value.map((item, index) => {
            const itemPath: JsonPath = [...path, index];
            // Filter wrapper too so non-matching items don't leave ghost action rows
            if (matchingPaths && !matchingPaths.has(serializePath(itemPath))) {
              return null;
            }
            return (
              <div
                key={`${index}-${getNodeType(item)}`}
                className="flex group/item items-start gap-2 mb-1.5"
              >
                <span className="mt-2 text-[11px] font-mono text-gray-400 dark:text-gray-500 w-7 shrink-0 text-right select-none">
                  [{index}]
                </span>
                <div className="flex-1 min-w-0">
                  <FormNode
                    path={itemPath}
                    value={item}
                    onChange={onChange}
                    onDelete={onDelete}
                    onRenameKey={onRenameKey}
                    onDuplicate={onDuplicate}
                    onMoveArrayItem={onMoveArrayItem}
                    onCopyPath={onCopyPath}
                    matchingPaths={matchingPaths}
                    expandCommand={expandCommand}
                    rootSchema={rootSchema}
                  />
                </div>
                <div className="flex items-center gap-0.5 sm:opacity-0 sm:group-hover/item:opacity-100 sm:focus-within:opacity-100 transition-opacity pt-1.5 shrink-0">
                  {onMoveArrayItem && (
                    <>
                      <button
                        type="button"
                        onClick={() => onMoveArrayItem(path, index, index - 1)}
                        disabled={index === 0}
                        className="p-1 bg-gray-100 dark:bg-gray-800 rounded disabled:opacity-30 hover:bg-gray-200 dark:hover:bg-gray-700"
                        title="Move up"
                        aria-label={`Move item ${index} up`}
                      >
                        <ArrowUp size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onMoveArrayItem(path, index, index + 1)}
                        disabled={index === value.length - 1}
                        className="p-1 bg-gray-100 dark:bg-gray-800 rounded disabled:opacity-30 hover:bg-gray-200 dark:hover:bg-gray-700"
                        title="Move down"
                        aria-label={`Move item ${index} down`}
                      >
                        <ArrowDown size={12} />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}

          <div className="flex items-center gap-2 mt-2">
            <button
              type="button"
              onClick={handleAddItem}
              className="flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-900 dark:text-emerald-400 dark:hover:text-emerald-300 py-1 px-2 rounded hover:bg-emerald-50 dark:hover:bg-emerald-900/20"
            >
              <Plus size={14} /> Add Item
            </button>
            <select
              value={addItemType}
              onChange={(e) => setAddItemType(e.target.value as JsonNodeType | 'auto')}
              aria-label="New array item type"
              className="text-xs px-1.5 py-0.5 rounded border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-600 dark:text-gray-300 outline-none"
            >
              <option value="auto">Auto (match siblings)</option>
              {NODE_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}
    </div>
  );
}

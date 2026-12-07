import { useState } from 'react';
import { X, ShieldCheck, Trash2, Upload } from 'lucide-react';
import type { JsonSchema } from '../types/json';
import { SCHEMA_PRESETS } from '../utils/schemaUtils';

export interface SchemaModalProps {
  isOpen: boolean;
  activeSchema: JsonSchema | null;
  activeSchemaLabel: string | null;
  onSelectSchema: (schema: JsonSchema | null, label: string | null) => void;
  onClose: () => void;
}

export function SchemaModal({
  isOpen,
  activeSchema,
  activeSchemaLabel,
  onSelectSchema,
  onClose,
}: SchemaModalProps) {
  const [customText, setCustomText] = useState(
    activeSchema ? JSON.stringify(activeSchema, null, 2) : ''
  );
  const [parseError, setParseError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleApplyCustom = () => {
    if (!customText.trim()) {
      onSelectSchema(null, null);
      setParseError(null);
      onClose();
      return;
    }
    try {
      const parsed = JSON.parse(customText) as JsonSchema;
      if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
        setParseError('JSON Schema must be a valid JSON object.');
        return;
      }
      setParseError(null);
      onSelectSchema(parsed, parsed.title || 'Custom Schema');
      onClose();
    } catch (err: unknown) {
      setParseError(err instanceof Error ? err.message : 'Invalid JSON Schema');
    }
  };

  const handleSchemaFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      if (typeof ev.target?.result === 'string') {
        setCustomText(ev.target.result);
        setParseError(null);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="JSON Schema configuration"
    >
      <div className="w-full max-w-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 dark:border-gray-700">
          <div className="flex items-center gap-2">
            <ShieldCheck size={18} className="text-blue-600 dark:text-blue-400" />
            <h2 className="font-semibold text-base text-gray-900 dark:text-gray-100">
              JSON Schema Validation
            </h2>
            {activeSchemaLabel && (
              <span className="text-xs px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300">
                Active: {activeSchemaLabel}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-500"
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-4 space-y-4 overflow-y-auto">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-2">
              Built-in Presets
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {SCHEMA_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    onSelectSchema(preset.schema, preset.name);
                    onClose();
                  }}
                  className="text-left p-2.5 rounded-lg border border-gray-200 dark:border-gray-700 hover:border-blue-500 dark:hover:border-blue-400 hover:bg-blue-50/40 dark:hover:bg-blue-900/20 transition-colors"
                >
                  <div className="font-medium text-sm text-gray-900 dark:text-gray-100">
                    {preset.name}
                  </div>
                  <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                    {preset.description}
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="custom-schema-input"
                className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400"
              >
                Custom JSON Schema
              </label>
              <label className="flex items-center gap-1 text-xs text-blue-600 dark:text-blue-400 hover:underline cursor-pointer">
                <Upload size={12} /> Load .json file
                <input
                  type="file"
                  accept=".json"
                  onChange={handleSchemaFile}
                  className="hidden"
                />
              </label>
            </div>
            <textarea
              id="custom-schema-input"
              rows={8}
              value={customText}
              onChange={(e) => setCustomText(e.target.value)}
              placeholder='{"type": "object", "properties": { ... }}'
              className="w-full p-2.5 font-mono text-xs bg-gray-50 dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            {parseError && (
              <p className="text-xs text-red-600 dark:text-red-400 mt-1">{parseError}</p>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between px-4 py-3 border-t border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/50">
          {activeSchema ? (
            <button
              type="button"
              onClick={() => {
                onSelectSchema(null, null);
                onClose();
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-md"
            >
              <Trash2 size={14} /> Clear Schema
            </button>
          ) : (
            <div />
          )}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 text-xs font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-md"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleApplyCustom}
              className="px-3 py-1.5 text-xs font-medium bg-blue-600 hover:bg-blue-700 text-white rounded-md"
            >
              Apply Schema
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

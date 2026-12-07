import { useMemo, useState } from 'react';
import type { ConfigFormat, JsonValue } from '../types/json';
import { cn } from '../utils/cn';
import {
  computeLineDiff,
  computeStructuralDiff,
  formatDiffValuePreview,
} from '../utils/diffUtils';

export interface DiffViewProps {
  originalText: string;
  currentText: string;
  originalData: JsonValue | undefined;
  currentData: JsonValue | undefined;
  format: ConfigFormat;
  isInvalid: boolean;
}

type DiffTab = 'lines' | 'structural';

export function DiffView({
  originalText,
  currentText,
  originalData,
  currentData,
  format,
  isInvalid,
}: DiffViewProps) {
  const [activeTab, setActiveTab] = useState<DiffTab>('lines');
  const [ignoreFormatting, setIgnoreFormatting] = useState(false);
  const [sortKeys, setSortKeys] = useState(false);

  const lineRows = useMemo(
    () => computeLineDiff(originalText, currentText, format, { ignoreFormatting, sortKeys }),
    [originalText, currentText, format, ignoreFormatting, sortKeys]
  );

  const structuralItems = useMemo(
    () => computeStructuralDiff(originalData, currentData),
    [originalData, currentData]
  );

  const stats = useMemo(() => {
    let added = 0;
    let removed = 0;
    for (const row of lineRows) {
      if (row.type === 'added') added++;
      if (row.type === 'removed') removed++;
    }
    return { added, removed };
  }, [lineRows]);

  const hasLineChanges = stats.added > 0 || stats.removed > 0;

  return (
    <div className="flex flex-col h-full bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden">
      <div className="flex flex-wrap justify-between items-center gap-2 px-3 py-2 border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800">
        <div className="flex items-center gap-3 text-sm">
          <div className="flex bg-gray-200/80 dark:bg-gray-700 p-0.5 rounded-md text-xs font-medium">
            <button
              type="button"
              onClick={() => setActiveTab('lines')}
              className={cn(
                'px-2.5 py-1 rounded transition-colors',
                activeTab === 'lines'
                  ? 'bg-white dark:bg-gray-600 text-gray-900 dark:text-white shadow-xs'
                  : 'text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white'
              )}
            >
              Line Diff
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('structural')}
              className={cn(
                'px-2.5 py-1 rounded transition-colors flex items-center gap-1.5',
                activeTab === 'structural'
                  ? 'bg-white dark:bg-gray-600 text-gray-900 dark:text-white shadow-xs'
                  : 'text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white'
              )}
            >
              Structural
              {structuralItems.length > 0 && (
                <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300">
                  {structuralItems.length}
                </span>
              )}
            </button>
          </div>

          {activeTab === 'lines' && hasLineChanges && (
            <div className="flex items-center gap-2 text-xs font-mono">
              <span className="text-green-600 dark:text-green-400">+{stats.added}</span>
              <span className="text-red-600 dark:text-red-400">-{stats.removed}</span>
            </div>
          )}

          {isInvalid && (
            <span className="text-amber-700 dark:text-amber-300 font-medium text-xs bg-amber-100 dark:bg-amber-900/40 px-2 py-0.5 rounded">
              Showing last valid state
            </span>
          )}
        </div>

        {activeTab === 'lines' && (
          <div className="flex items-center gap-4 text-xs text-gray-600 dark:text-gray-300">
            <label className="flex items-center gap-1.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={ignoreFormatting}
                onChange={(e) => setIgnoreFormatting(e.target.checked)}
                className="rounded border-gray-300 dark:border-gray-600 text-blue-600 focus:ring-blue-500"
              />
              Ignore formatting
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={sortKeys}
                onChange={(e) => setSortKeys(e.target.checked)}
                className="rounded border-gray-300 dark:border-gray-600 text-blue-600 focus:ring-blue-500"
              />
              Sort keys
            </label>
          </div>
        )}
      </div>

      {activeTab === 'lines' ? (
        <div className="flex-1 overflow-auto font-mono text-xs sm:text-sm">
          {!hasLineChanges ? (
            <div className="text-gray-500 dark:text-gray-400 italic text-center py-12">
              No changes detected.
            </div>
          ) : (
            <table className="w-full border-collapse">
              <tbody>
                {lineRows.map((row, idx) => (
                  <tr
                    key={idx}
                    className={cn(
                      row.type === 'added' && 'bg-green-50 dark:bg-green-950/50',
                      row.type === 'removed' && 'bg-red-50 dark:bg-red-950/50'
                    )}
                  >
                    <td className="w-10 px-2 py-0.5 text-right select-none text-gray-400 dark:text-gray-500 border-r border-gray-200 dark:border-gray-800">
                      {row.oldLine ?? ''}
                    </td>
                    <td className="w-10 px-2 py-0.5 text-right select-none text-gray-400 dark:text-gray-500 border-r border-gray-200 dark:border-gray-800">
                      {row.newLine ?? ''}
                    </td>
                    <td
                      className={cn(
                        'w-6 text-center select-none font-bold',
                        row.type === 'added' && 'text-green-700 dark:text-green-400',
                        row.type === 'removed' && 'text-red-700 dark:text-red-400',
                        row.type === 'context' && 'text-gray-400'
                      )}
                    >
                      {row.type === 'added' ? '+' : row.type === 'removed' ? '-' : ' '}
                    </td>
                    <td
                      className={cn(
                        'px-2 py-0.5 whitespace-pre-wrap break-all',
                        row.type === 'added' && 'text-green-900 dark:text-green-200',
                        row.type === 'removed' && 'text-red-900 dark:text-red-200',
                        row.type === 'context' && 'text-gray-700 dark:text-gray-300'
                      )}
                    >
                      {row.content}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      ) : (
        <div className="flex-1 overflow-auto p-4">
          {structuralItems.length === 0 ? (
            <div className="text-gray-500 dark:text-gray-400 italic text-center py-12">
              No structural changes detected.
            </div>
          ) : (
            <div className="space-y-2">
              {structuralItems.map((item) => (
                <div
                  key={`${item.kind}:${item.pathLabel}`}
                  className={cn(
                    'flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-lg border text-sm',
                    item.kind === 'added' &&
                      'bg-green-50/70 dark:bg-green-950/30 border-green-200 dark:border-green-800',
                    item.kind === 'removed' &&
                      'bg-red-50/70 dark:bg-red-950/30 border-red-200 dark:border-red-800',
                    item.kind === 'changed' &&
                      'bg-amber-50/70 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800'
                  )}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={cn(
                        'px-2 py-0.5 rounded text-xs font-semibold uppercase tracking-wide shrink-0',
                        item.kind === 'added' &&
                          'bg-green-200 dark:bg-green-900 text-green-900 dark:text-green-200',
                        item.kind === 'removed' &&
                          'bg-red-200 dark:bg-red-900 text-red-900 dark:text-red-200',
                        item.kind === 'changed' &&
                          'bg-amber-200 dark:bg-amber-900 text-amber-900 dark:text-amber-200'
                      )}
                    >
                      {item.kind}
                    </span>
                    <code className="font-mono text-xs sm:text-sm text-gray-800 dark:text-gray-200 truncate">
                      {item.pathLabel}
                    </code>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
                    {item.kind !== 'added' && (
                      <span className="px-2 py-0.5 rounded bg-red-100 dark:bg-red-900/50 text-red-800 dark:text-red-200 line-through">
                        {formatDiffValuePreview(item.oldValue)}
                      </span>
                    )}
                    {item.kind === 'changed' && (
                      <span className="text-gray-400 dark:text-gray-500">→</span>
                    )}
                    {item.kind !== 'removed' && (
                      <span className="px-2 py-0.5 rounded bg-green-100 dark:bg-green-900/50 text-green-800 dark:text-green-200">
                        {formatDiffValuePreview(item.newValue)}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default DiffView;

import CodeMirror from '@uiw/react-codemirror';
import { json, jsonParseLinter } from '@codemirror/lang-json';
import { linter, lintGutter } from '@codemirror/lint';
import type { ConfigFormat } from '../types/json';

const JSON_EXTENSIONS = [json(), linter(jsonParseLinter()), lintGutter()];
const JSONC_EXTENSIONS = [json()];
const PLAIN_EXTENSIONS: never[] = [];

const BASIC_SETUP = {
  lineNumbers: true,
  foldGutter: true,
  bracketMatching: true,
  autocompletion: true,
  history: false, // Delegated to useUnifiedHistory for unified Undo/Redo
  tabSize: 2,
};

export interface JsonEditorProps {
  codeText: string;
  onChange: (value: string) => void;
  isDarkTheme?: boolean;
  format?: ConfigFormat;
}

export function JsonEditor({
  codeText,
  onChange,
  isDarkTheme = false,
  format = 'json',
}: JsonEditorProps) {
  const extensions =
    format === 'json'
      ? JSON_EXTENSIONS
      : format === 'jsonc'
        ? JSONC_EXTENSIONS
        : PLAIN_EXTENSIONS;

  return (
    <div className="h-full w-full overflow-auto border-t md:border-t-0 border-gray-200 dark:border-gray-700 bg-white dark:bg-[#282c34]">
      <CodeMirror
        value={codeText}
        height="100%"
        extensions={extensions}
        onChange={onChange}
        theme={isDarkTheme ? 'dark' : 'light'}
        className="h-full text-sm font-mono"
        basicSetup={BASIC_SETUP}
      />
    </div>
  );
}

export default JsonEditor;

import type { ConfigFormat } from '../types/json';

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB safety limit
const MAX_SHARE_PAYLOAD_CHARS = 12_000;

export function getMimeTypeForFormat(format: ConfigFormat): string {
  switch (format) {
    case 'json':
    case 'jsonc':
      return 'application/json';
    case 'yaml':
      return 'application/x-yaml';
    case 'toml':
      return 'application/toml';
  }
}

export function downloadFile(
  filename: string,
  content: string,
  format: ConfigFormat = 'json'
): void {
  const element = document.createElement('a');
  const file = new Blob([content], { type: getMimeTypeForFormat(format) });
  const objectUrl = URL.createObjectURL(file);
  element.href = objectUrl;
  element.download = filename;
  document.body.appendChild(element);
  element.click();
  document.body.removeChild(element);
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

export function handleFileUpload(
  file: File,
  onLoad: (content: string, filename: string) => void,
  onError?: (message: string) => void
): void {
  if (file.size > MAX_FILE_SIZE_BYTES) {
    onError?.(`File "${file.name}" exceeds the 10 MB browser safety limit.`);
    return;
  }

  const reader = new FileReader();
  reader.onload = (e) => {
    const text = e.target?.result;
    if (typeof text === 'string') {
      onLoad(text, file.name);
    } else {
      onError?.(`Could not read "${file.name}" as UTF-8 text.`);
    }
  };
  reader.onerror = () => {
    onError?.(`Failed to read file "${file.name}".`);
  };
  reader.readAsText(file);
}

export interface SharedPayload {
  fileName: string;
  format: ConfigFormat;
  content: string;
}

export function encodeShareHash(payload: SharedPayload): string | null {
  try {
    const json = JSON.stringify(payload);
    if (json.length > MAX_SHARE_PAYLOAD_CHARS) return null;
    const bytes = new TextEncoder().encode(json);
    let binary = '';
    for (const b of bytes) {
      binary += String.fromCharCode(b);
    }
    const base64 = btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    return `#data=${base64}`;
  } catch {
    return null;
  }
}

export function decodeShareHash(hash: string): SharedPayload | null {
  if (!hash.startsWith('#data=')) return null;
  try {
    const raw = hash.slice('#data='.length).replace(/-/g, '+').replace(/_/g, '/');
    const padded = raw + '='.repeat((4 - (raw.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as Partial<SharedPayload>;
    if (
      typeof parsed.content === 'string' &&
      typeof parsed.fileName === 'string' &&
      (parsed.format === 'json' ||
        parsed.format === 'jsonc' ||
        parsed.format === 'yaml' ||
        parsed.format === 'toml')
    ) {
      return {
        fileName: parsed.fileName,
        format: parsed.format,
        content: parsed.content,
      };
    }
    return null;
  } catch {
    return null;
  }
}

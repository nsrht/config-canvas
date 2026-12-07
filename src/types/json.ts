import type { LosslessNumber } from 'lossless-json';

export type JsonPrimitive = string | number | boolean | null | LosslessNumber;
export type JsonObject = { [key: string]: JsonValue };
export type JsonArray = JsonValue[];
export type JsonValue = JsonPrimitive | JsonObject | JsonArray;

export type JsonPathSegment = string | number;
export type JsonPath = JsonPathSegment[];

export type JsonNodeType = 'string' | 'number' | 'boolean' | 'null' | 'object' | 'array';

export type ConfigFormat = 'json' | 'jsonc' | 'yaml' | 'toml';

export type VisualEditorMode = 'form' | 'node';
export type WorkspaceLayout = 'split' | 'visual' | 'code' | 'diff';
export type ThemePreference = 'light' | 'dark' | 'system';

export interface JsonSchema {
  $schema?: string;
  title?: string;
  description?: string;
  type?: JsonNodeType | JsonNodeType[] | 'integer';
  enum?: unknown[];
  default?: unknown;
  minimum?: number;
  maximum?: number;
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  properties?: Record<string, JsonSchema>;
  required?: string[];
  items?: JsonSchema;
  additionalProperties?: boolean | JsonSchema;
}

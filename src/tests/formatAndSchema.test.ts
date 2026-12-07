import { describe, it, expect } from 'vitest';
import {
  detectFormatFromFilename,
  parseConfig,
  replaceFileExtension,
  stringifyConfig,
} from '../utils/formatUtils';
import {
  detectPresetSchema,
  resolveSchemaForPath,
  validateValueWithSchema,
} from '../utils/schemaUtils';
import { decodeShareHash, encodeShareHash } from '../utils/fileUtils';
import type { JsonObject } from '../types/json';

describe('formatUtils', () => {
  it('detects config format from file names', () => {
    expect(detectFormatFromFilename('config.json')).toBe('json');
    expect(detectFormatFromFilename('tsconfig.json')).toBe('jsonc');
    expect(detectFormatFromFilename('settings.jsonc')).toBe('jsonc');
    expect(detectFormatFromFilename('docker-compose.yml')).toBe('yaml');
    expect(detectFormatFromFilename('app.yaml')).toBe('yaml');
    expect(detectFormatFromFilename('Cargo.toml')).toBe('toml');
    expect(replaceFileExtension('config.json', 'yaml')).toBe('config.yaml');
  });

  it('parses JSONC with comments and trailing commas', () => {
    const jsonc = `{
      // inline comment
      "strict": true,
      "target": "ES2022",
    }`;
    const result = parseConfig(jsonc, 'jsonc');
    expect(result.isValid).toBe(true);
    expect((result.data as JsonObject).strict).toBe(true);
    expect((result.data as JsonObject).target).toBe('ES2022');
  });

  it('round-trips YAML and TOML formats', () => {
    const yamlRes = parseConfig('server:\n  port: 8080\n  ssl: false\n', 'yaml');
    expect(yamlRes.isValid).toBe(true);
    const tomlOut = stringifyConfig(yamlRes.data, 'toml');
    expect(tomlOut).toContain('port = 8080');

    const tomlRes = parseConfig(tomlOut, 'toml');
    expect(tomlRes.isValid).toBe(true);
    const yamlOut = stringifyConfig(tomlRes.data, 'yaml');
    expect(yamlOut).toContain('port: 8080');
  });
});

describe('schemaUtils', () => {
  it('auto-detects preset schemas and validates values', () => {
    const preset = detectPresetSchema('package.json');
    expect(preset?.id).toBe('package-json');

    const typeSchema = resolveSchemaForPath(preset!.schema, ['type']);
    expect(typeSchema?.enum).toContain('module');
    expect(validateValueWithSchema('module', typeSchema)).toEqual([]);
    expect(validateValueWithSchema('invalid-type', typeSchema).length).toBeGreaterThan(0);

    const serverPreset = detectPresetSchema('config.json');
    const portSchema = resolveSchemaForPath(serverPreset!.schema, ['server', 'port']);
    expect(validateValueWithSchema(8080, portSchema)).toEqual([]);
    expect(validateValueWithSchema(99999, portSchema).length).toBeGreaterThan(0);
  });
});

describe('share hash encoding', () => {
  it('encodes and decodes UTF-8 payloads losslessly', () => {
    const hash = encodeShareHash({
      fileName: 'ayar.json',
      format: 'json',
      content: '{"mesaj": "Merhaba 🚀"}',
    });
    expect(hash).toBeTruthy();
    const decoded = decodeShareHash(hash!);
    expect(decoded).toEqual({
      fileName: 'ayar.json',
      format: 'json',
      content: '{"mesaj": "Merhaba 🚀"}',
    });
  });
});

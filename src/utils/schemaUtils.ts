import type { JsonPath, JsonSchema, JsonValue } from '../types/json';
import { getNodeType, isNumericValue, isPlainObject } from './jsonUtils';

export interface SchemaPreset {
  id: string;
  name: string;
  description: string;
  filePattern: RegExp;
  schema: JsonSchema;
}

export const SCHEMA_PRESETS: SchemaPreset[] = [
  {
    id: 'package-json',
    name: 'package.json',
    description: 'Node.js package manifest schema',
    filePattern: /^package\.json$/i,
    schema: {
      title: 'package.json',
      type: 'object',
      required: ['name', 'version'],
      properties: {
        name: {
          type: 'string',
          description: 'Package name (lowercase, URL-safe)',
          pattern: '^(@[a-z0-9-~][a-z0-9-._~]*/)?[a-z0-9-~][a-z0-9-._~]*$',
        },
        version: {
          type: 'string',
          description: 'Semantic version (e.g. 1.0.0)',
          pattern: '^\\d+\\.\\d+\\.\\d+',
        },
        description: { type: 'string', description: 'Short package summary' },
        private: { type: 'boolean', description: 'Prevent accidental publishing to npm' },
        type: {
          type: 'string',
          description: 'Module format for .js files',
          enum: ['module', 'commonjs'],
        },
        license: {
          type: 'string',
          description: 'SPDX license identifier',
          enum: ['MIT', 'Apache-2.0', 'ISC', 'BSD-3-Clause', 'GPL-3.0-only', 'UNLICENSED'],
        },
        scripts: {
          type: 'object',
          description: 'Lifecycle and custom npm scripts',
        },
        dependencies: {
          type: 'object',
          description: 'Runtime production dependencies',
        },
        devDependencies: {
          type: 'object',
          description: 'Development-only dependencies',
        },
      },
    },
  },
  {
    id: 'tsconfig-json',
    name: 'tsconfig.json',
    description: 'TypeScript compiler configuration schema',
    filePattern: /^tsconfig(\..+)?\.jsonc?$/i,
    schema: {
      title: 'tsconfig.json',
      type: 'object',
      properties: {
        compilerOptions: {
          type: 'object',
          description: 'TypeScript compiler flags',
          properties: {
            target: {
              type: 'string',
              description: 'ECMAScript target version',
              enum: ['ES2020', 'ES2021', 'ES2022', 'ES2023', 'ESNext'],
            },
            module: {
              type: 'string',
              description: 'Module code generation format',
              enum: ['ESNext', 'NodeNext', 'CommonJS', 'Preserve'],
            },
            moduleResolution: {
              type: 'string',
              description: 'Strategy for resolving module imports',
              enum: ['bundler', 'nodenext', 'node'],
            },
            jsx: {
              type: 'string',
              description: 'JSX emit mode',
              enum: ['react-jsx', 'react-jsxdev', 'preserve', 'react'],
            },
            strict: { type: 'boolean', description: 'Enable all strict type-checking options' },
            noEmit: { type: 'boolean', description: 'Disable emitting compiled files' },
            skipLibCheck: { type: 'boolean', description: 'Skip type checking of .d.ts files' },
          },
        },
        include: {
          type: 'array',
          description: 'Glob patterns of files to include',
          items: { type: 'string' },
        },
        exclude: {
          type: 'array',
          description: 'Glob patterns of files to exclude',
          items: { type: 'string' },
        },
      },
    },
  },
  {
    id: 'app-config',
    name: 'App Server Config',
    description: 'Generic web service configuration schema',
    filePattern: /^config\.(json|yaml|yml|toml)$/i,
    schema: {
      title: 'Application Config',
      type: 'object',
      properties: {
        server: {
          type: 'object',
          description: 'HTTP server binding and TLS settings',
          required: ['port', 'host'],
          properties: {
            port: {
              type: 'integer',
              description: 'TCP port number (1-65535)',
              minimum: 1,
              maximum: 65535,
            },
            host: { type: 'string', description: 'Hostname or IP address to bind' },
            enableSsl: { type: 'boolean', description: 'Enable HTTPS / TLS termination' },
          },
        },
        database: {
          type: 'object',
          description: 'Database connection configuration',
          properties: {
            type: {
              type: 'string',
              description: 'Database engine',
              enum: ['postgres', 'mysql', 'sqlite', 'mongodb'],
            },
            url: { type: 'string', description: 'Connection URI' },
            poolSize: {
              type: 'integer',
              description: 'Max pooled database connections',
              minimum: 1,
              maximum: 500,
            },
          },
        },
      },
    },
  },
];

export function detectPresetSchema(filename: string): SchemaPreset | undefined {
  return SCHEMA_PRESETS.find((preset) => preset.filePattern.test(filename));
}

export function resolveSchemaForPath(
  rootSchema: JsonSchema | null | undefined,
  path: JsonPath
): JsonSchema | undefined {
  if (!rootSchema) return undefined;
  let current: JsonSchema | undefined = rootSchema;

  for (const segment of path) {
    if (!current) return undefined;
    if (typeof segment === 'number') {
      current = current.items;
    } else if (current.properties && segment in current.properties) {
      current = current.properties[segment];
    } else if (current.additionalProperties && typeof current.additionalProperties === 'object') {
      current = current.additionalProperties;
    } else {
      return undefined;
    }
  }

  return current;
}

export function validateValueWithSchema(
  value: JsonValue,
  schema: JsonSchema | undefined
): string[] {
  if (!schema) return [];
  const errors: string[] = [];
  const actualType = getNodeType(value);

  if (schema.type) {
    const allowed = Array.isArray(schema.type) ? schema.type : [schema.type];
    const matches = allowed.some((expected) => {
      if (expected === 'integer') {
        return actualType === 'number' && /^-?\d+$/.test(String(value));
      }
      return expected === actualType;
    });
    if (!matches) {
      errors.push(`Expected ${allowed.join(' or ')}, got ${actualType}`);
    }
  }

  if (schema.enum && schema.enum.length > 0) {
    const comparable = isNumericValue(value) ? Number(value.toString()) : value;
    const inEnum = schema.enum.some((item) => item === comparable || String(item) === String(value));
    if (!inEnum) {
      errors.push(`Must be one of: ${schema.enum.map(String).join(', ')}`);
    }
  }

  if (typeof value === 'string') {
    if (schema.minLength !== undefined && value.length < schema.minLength) {
      errors.push(`Minimum length is ${schema.minLength}`);
    }
    if (schema.maxLength !== undefined && value.length > schema.maxLength) {
      errors.push(`Maximum length is ${schema.maxLength}`);
    }
    if (schema.pattern) {
      try {
        const regex = new RegExp(schema.pattern);
        if (!regex.test(value)) {
          errors.push(`Does not match pattern /${schema.pattern}/`);
        }
      } catch {
        // Ignore invalid schema regex
      }
    }
  }

  if (isNumericValue(value)) {
    const num = Number(value.toString());
    if (Number.isFinite(num)) {
      if (schema.minimum !== undefined && num < schema.minimum) {
        errors.push(`Must be >= ${schema.minimum}`);
      }
      if (schema.maximum !== undefined && num > schema.maximum) {
        errors.push(`Must be <= ${schema.maximum}`);
      }
    }
  }

  if (isPlainObject(value) && schema.required) {
    for (const reqKey of schema.required) {
      if (!(reqKey in value)) {
        errors.push(`Missing required field "${reqKey}"`);
      }
    }
  }

  return errors;
}

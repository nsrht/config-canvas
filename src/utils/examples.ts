import type { ConfigFormat } from '../types/json';

export interface ExampleFile {
  id: string;
  label: string;
  fileName: string;
  format: ConfigFormat;
  content: string;
}

export const exampleFiles: ExampleFile[] = [
  {
    id: 'config-json',
    label: 'config.json (Complex)',
    fileName: 'config.json',
    format: 'json',
    content: `{
  "server": {
    "port": 8080,
    "host": "localhost",
    "enableSsl": false,
    "credentials": null
  },
  "database": {
    "type": "postgres",
    "url": "postgres://user:pass@localhost/db",
    "poolSize": 10
  },
  "features": [
    "auth",
    "logging",
    "metrics"
  ],
  "metricsConfig": {
    "interval": 60,
    "tags": [
      "prod",
      "v1"
    ]
  },
  "unsafeNumbers": {
    "maxId": 9007199254740995,
    "longFloat": 1.234567890123456789
  }
}`,
  },
  {
    id: 'package-json',
    label: 'package.json (Schema Preset)',
    fileName: 'package.json',
    format: 'json',
    content: `{
  "name": "config-canvas",
  "version": "2.0.0",
  "private": true,
  "type": "module",
  "license": "MIT",
  "scripts": {
    "dev": "vite",
    "build": "tsc -b && vite build",
    "test": "vitest run"
  }
}`,
  },
  {
    id: 'tsconfig-jsonc',
    label: 'tsconfig.json (JSONC)',
    fileName: 'tsconfig.json',
    format: 'jsonc',
    content: `{
  // TypeScript compiler configuration
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "strict": true,
    "noEmit": true,
  },
  "include": ["src"]
}`,
  },
  {
    id: 'docker-yaml',
    label: 'docker-compose.yaml (YAML)',
    fileName: 'docker-compose.yaml',
    format: 'yaml',
    content: `services:
  api:
    image: node:22-alpine
    restart: always
    ports:
      - "3000:3000"
    environment:
      NODE_ENV: production
      LOG_LEVEL: info
  db:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: app
      POSTGRES_USER: postgres
`,
  },
  {
    id: 'app-toml',
    label: 'config.toml (TOML)',
    fileName: 'config.toml',
    format: 'toml',
    content: `[server]
host = "0.0.0.0"
port = 8080
enableSsl = false

[database]
type = "postgres"
url = "postgres://user:pass@localhost/db"
poolSize = 15

[logging]
level = "info"
targets = ["stdout", "file"]
`,
  },
  {
    id: 'empty-json',
    label: 'empty.json (Empty)',
    fileName: 'empty.json',
    format: 'json',
    content: `{}`,
  },
];

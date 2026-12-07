# ConfigCanvas

ConfigCanvas is a local-first, browser-based visual configuration editor for **JSON**, **JSONC**, **YAML**, and **TOML** files. Drop any config file into the browser and edit it using either a clean **Form View**, an **n8n-style interactive Node Graph Canvas**, or a live **CodeMirror 6** editor — with instant two-way synchronization, unified undo/redo, JSON Schema validation, and structural diffing.

## Features

- **100% Local-First**: All parsing, validation, graph layout, and diffing happen directly in your browser. Nothing is uploaded to any server.
- **Dual Visual Modes (User-Selectable)**:
  - **Normal Form Mode**: Structured tree form with inline field creation, key renaming, type switching on every node, duplication, smart array item templates, JSONPath copy, expand/collapse all, and single-pass search.
  - **Node Canvas Mode (n8n-style)**: Interactive node-and-edge graph powered by React Flow & Dagre. Edit scalar fields directly inside cards, drag-and-drop new Object/Array nodes from the palette, drag edges between ports to reparent nested branches (with cycle prevention), toggle branch collapse, pan/zoom/minimap, and auto-layout in one click.
- **Multi-Format Support**: Open, edit, format, and convert live between **JSON**, **JSONC** (comments & trailing commas), **YAML**, and **TOML**.
- **Two-Way Live Synchronization**: Resizable split-pane view pairing Form or Node Canvas with CodeMirror 6, plus full-screen Visual, Code, and Diff layouts.
- **Unified Undo / Redo**: Single history stack (`Ctrl/Cmd+Z`, `Ctrl/Cmd+Shift+Z`) shared seamlessly across Form, Node Canvas, and Code editor.
- **Precision-Safe Numbers**: Powered by `lossless-json` so large 64-bit integers and high-precision floats are preserved exactly, with optional unlock for exact string-backed editing.
- **JSON Schema Validation**: Built-in presets (`package.json`, `tsconfig.json`, server config) plus custom JSON Schema upload/paste with `enum` dropdowns, field descriptions, and live inline validation.
- **Line & Structural Diff**: Compare edits against the originally loaded file with line numbers, canonical formatting normalization (without corrupting string values), key sorting, and a semantic Added/Removed/Changed path summary.
- **Local Productivity**: Drag-and-drop file loading, automatic `localStorage` draft recovery, shareable local `#data=` URLs, clipboard copy, and Light / Dark / System themes.

## Tech Stack

- **React 19** + **TypeScript**
- **Vite 8** + **Tailwind CSS v4**
- **CodeMirror 6** (`@uiw/react-codemirror`)
- **React Flow** (`@xyflow/react`) + **Dagre** (`@dagrejs/dagre`) — lazy-loaded
- **lossless-json**, **jsonc-parser**, **js-yaml**, **smol-toml**, **diff**
- **Vitest** + **React Testing Library** + **Oxlint**

## Development

### Installation
```bash
npm install
```

### Start Development Server
```bash
npm run dev
```

### Quality Checks
```bash
npm run lint
npm run typecheck
npm test
```

### Build for Production
```bash
npm run build
```

## Deployment

ConfigCanvas builds into a purely static bundle in `dist/` and deploys automatically to GitHub Pages via `.github/workflows/deploy.yml` whenever `main` passes lint, typecheck, and tests.

## License

MIT

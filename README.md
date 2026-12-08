<div align="center">

# ConfigCanvas

**Local-first visual configuration editor for JSON, JSONC, YAML, and TOML**

Edit complex configuration files using a clean **Form View**, an **n8n-style interactive Node Graph Canvas**, or a live **CodeMirror 6** editor — with instant two-way sync, unified undo/redo, JSON Schema validation, and line & structural diffing.

[Live Demo](https://nsrht.github.io/config-canvas/) · [Türkçe README (README_TR.md)](./README_TR.md)

[![Deploy to GitHub Pages](https://github.com/nsrht/config-canvas/actions/workflows/deploy.yml/badge.svg)](https://github.com/nsrht/config-canvas/actions/workflows/deploy.yml)
[![React 19](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-6-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite 8](https://img.shields.io/badge/Vite-8-646cff?logo=vite&logoColor=white)](https://vite.dev/)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](#license)

<br />

![ConfigCanvas — Node Canvas Mode (Light Theme)](docs/screenshots/node-canvas-light.png)

</div>

---

## Screenshots

### n8n-style Node Canvas & Dark Theme (Multi-Format YAML)

Explore and edit deeply nested configs visually as connected cards with inline scalar editing, drag-and-drop node creation, edge reparenting (with cycle prevention), branch collapse, minimap navigation, and live format conversion between **JSON**, **JSONC**, **YAML**, and **TOML**.

![ConfigCanvas — Dark Theme Node Canvas with YAML](docs/screenshots/node-canvas-dark-yaml.png)

### Structured Form Mode & JSON Schema Support

Prefer a structured tree form? Switch to **Form Mode** at any time for inline field editing, key renaming, per-field type switching, schema descriptions and `enum` dropdowns, smart sibling-matched array items, JSONPath copying, and instant search.

![ConfigCanvas — Form Mode with Split JSON Editor](docs/screenshots/form-mode.png)

### Line & Structural Diff Comparison

Review every edit against the originally loaded file using either **Line Diff** (with optional formatting normalization and key sorting) or **Structural Diff** (semantic `ADDED` / `REMOVED` / `CHANGED` JSONPath summary).

| Line Diff | Structural Diff |
| :---: | :---: |
| ![Line Diff View](docs/screenshots/diff-line.png) | ![Structural Diff View](docs/screenshots/diff-structural.png) |

---

## Features

- **100% Local-First**: All parsing, validation, graph layout, and diffing run entirely in your browser. No files or config data ever leave your machine.
- **Dual Visual Modes (User-Selectable)**:
  - **Node Canvas Mode (n8n-style)**: Interactive node-and-edge graph powered by React Flow & Dagre. Edit scalar fields directly inside cards, drag-and-drop new Object/Array nodes from the palette, drag edges between ports to reparent nested branches (with cycle prevention), collapse/expand branches, pan/zoom/minimap, and auto-arrange with one click.
  - **Normal Form Mode**: Structured tree form with inline field creation, key renaming, type switching on every node, duplication, smart array item templates, JSONPath copy, expand/collapse all, and single-pass search.
- **Multi-Format Support**: Open, edit, format, and convert live between **JSON**, **JSONC** (comments & trailing commas), **YAML**, and **TOML**.
- **Two-Way Live Synchronization**: Resizable split-pane view pairing Form or Node Canvas with **CodeMirror 6**, plus full-screen Visual, Code, and Diff layouts.
- **Unified Undo / Redo**: Single history stack shared seamlessly across Form, Node Canvas, and Code editor.
- **Precision-Safe Numbers**: Powered by `lossless-json` so large 64-bit integers and high-precision floats are preserved without IEEE-754 precision loss, with optional unlock for exact string-backed editing.
- **JSON Schema Validation**: Built-in presets (`App Server Config`, `package.json`, `tsconfig.json`) plus custom JSON Schema upload/paste with `enum` dropdowns, field descriptions, and live inline validation.
- **Line & Structural Diff**: Compare edits against the originally loaded file with line numbers, canonical formatting normalization (without corrupting string values), key sorting, and a semantic Added/Removed/Changed path summary.
- **Local Productivity**: Drag-and-drop file loading, automatic `localStorage` draft recovery, shareable local `#data=` URLs, clipboard copy, and Light / Dark / System themes.

---

## Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Ctrl / Cmd + Z` | Undo |
| `Ctrl / Cmd + Shift + Z` or `Ctrl / Cmd + Y` | Redo |
| `Ctrl / Cmd + S` | Download current config file |
| `Ctrl / Cmd + Shift + F` | Format current document |
| `Enter` / `Esc` | Confirm / cancel inline key rename or new field input |

---

## Tech Stack

| Category | Technologies |
| :--- | :--- |
| **UI & Styling** | React 19, TypeScript, Tailwind CSS v4, Lucide Icons |
| **Build Tooling** | Vite 8 |
| **Code Editor** | CodeMirror 6 (`@uiw/react-codemirror`, `@codemirror/lang-json`, `@codemirror/lint`) |
| **Node Graph** | React Flow (`@xyflow/react`) + Dagre (`@dagrejs/dagre`) — lazy-loaded |
| **Formats & Diff** | `lossless-json`, `jsonc-parser`, `js-yaml`, `smol-toml`, `diff` |
| **Quality & Tests** | Vitest, React Testing Library, Oxlint |

---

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

---

## Deployment

ConfigCanvas builds into a purely static bundle in `dist/` and deploys automatically to GitHub Pages via [`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml) whenever `main` passes lint, typecheck, and tests.

Live URL: **https://nsrht.github.io/config-canvas/**

---

## License

MIT

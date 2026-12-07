import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  base: '/config-canvas/',
  plugins: [react(), tailwindcss()],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'codemirror',
              test: /node_modules[\\/](@codemirror|@uiw[\\/]react-codemirror|@lezer)/,
            },
            {
              name: 'xyflow',
              test: /node_modules[\\/](@xyflow|@dagrejs)/,
            },
            {
              name: 'formats',
              test: /node_modules[\\/](js-yaml|smol-toml|jsonc-parser|lossless-json|diff)/,
            },
          ],
        },
      },
    },
  },
})

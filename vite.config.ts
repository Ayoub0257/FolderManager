import { cpSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Preserve PDF.js's relative filenames, including font and decoder licenses.
for (const dir of ['cmaps', 'standard_fonts', 'wasm', 'iccs']) {
  cpSync('node_modules/pdfjs-dist/' + dir, 'public/pdfjs/' + dir, { recursive: true })
}
cpSync('node_modules/@fontsource-variable/inter/LICENSE', 'public/INTER-LICENSE.txt')
for (const name of ['LICENSE', 'LICENSE.pdfium']) {
  cpSync('node_modules/@embedpdf/pdfium/' + name, 'public/pdfium/' + name + '.txt')
}

export default defineConfig({
  base: './',
  worker: { format: 'es' },
  optimizeDeps: { include: ['pdf-lib', 'pdfjs-dist', 'jszip'] },
  server: { forwardConsole: false, host: '127.0.0.1', port: 48651, strictPort: true },
  preview: { host: '127.0.0.1', port: 48651, strictPort: true },
  plugins: [
    react(),
    {
      name: 'production-csp',
      apply: 'build',
      transformIndexHtml: (html) => html.replace("'wasm-unsafe-eval' 'unsafe-inline'", "'wasm-unsafe-eval'"),
    },
  ],
  build: { target: 'es2022', license: { fileName: 'THIRD-PARTY.md' } },
})

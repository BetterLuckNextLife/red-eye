import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { basename } from 'node:path'
import { Buffer } from 'node:buffer'

export default defineConfig({
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
        secure: false,
        ws: true,
      },
    },
  },
  plugins: [
    {
      name: 'hexa-local-font-assets',
      enforce: 'pre',
      apply: 'build',
      transform(code, id) {
        if (!id.includes('@kaspersky/hexa-ui-core/') || !id.endsWith('.woff2.js')) return;
        // The production CSP accepts same-origin font files. Hexa exports data URLs.
        const match = code.match(/"data:font\/woff2;base64,([A-Za-z0-9+/=]+)"/);
        if (!match) return;
        const ref = this.emitFile({
          type: 'asset',
          name: basename(id, '.js'),
          source: Buffer.from(match[1], 'base64'),
        });
        return code.replace(match[0], `import.meta.ROLLUP_FILE_URL_${ref}`);
      },
    },
    {
      name: 'hexa-offline-dropdown',
      enforce: 'pre',
      transform(code, id) {
        if (!id.includes('@kaspersky/hexa-ui/src/dropdown/styles/Dropdown.module.scss.js')) return;
        // Upstream includes an unused rc-menu CDN faces. UIF renders
        // SVG icons; remove those legacy faces so all assets stay self-hosted.
        return code.replace(/@font-face \{\\n\s*font-family: \\"(?:FontAwesome|anticon)\\";[\s\S]*?\}/g, '');
      },
    },
    react(),
  ],
})

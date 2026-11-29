import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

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
      name: 'hexa-offline-dropdown',
      enforce: 'pre',
      transform(code, id) {
        if (!id.includes('@kaspersky/hexa-ui/src/dropdown/styles/Dropdown.module.scss.js')) return;
        // Upstream includes an unused rc-menu FontAwesome CDN face. UIF renders
        // SVG icons; remove only that legacy face so all assets stay self-hosted.
        return code.replace(/@font-face \{\\n\s*font-family: \\"FontAwesome\\";[\s\S]*?\}/g, '');
      },
    },
    react(),
  ],
})

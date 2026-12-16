import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'
import { existsSync } from 'node:fs'

const optimized = ['o2ol-approved-logo', 'o2ol-header-logo', 'o2ol-hero'].every(name => existsSync(path.resolve('public/assets', name + '-display.webp')))

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), {
    name: 'o2ol-display-assets',
    transformIndexHtml(html) {
      return optimized ? html.replaceAll('/assets/o2ol-approved-logo.png', '/assets/o2ol-approved-logo-display.webp')
        .replace('</head>', '<link rel="preload" as="image" href="/assets/o2ol-header-logo-display.webp" fetchpriority="high" /></head>') : html
    }
  }],
  define: { 'import.meta.env.VITE_O2OL_OPTIMIZED_IMAGES': JSON.stringify(optimized ? '1' : '0') },
  server: {
    allowedHosts: true
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
    extensions: ['.mjs', '.js', '.jsx', '.ts', '.tsx', '.json']
  },
  optimizeDeps: {
    esbuildOptions: {
      loader: {
        '.js': 'jsx',
      },
    },
  },
}) 
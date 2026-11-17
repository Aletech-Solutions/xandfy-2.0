import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

// Writes dist/precache-manifest.json: every file of this build, so the service
// worker (public/sw.js) can cache the whole app, including lazy-loaded pages.
const precacheManifest = () => ({
  name: 'precache-manifest',
  apply: 'build',
  generateBundle(_, bundle) {
    const files = Object.keys(bundle).filter((f) => !f.endsWith('.map'))
    const version = Date.now().toString(36)
    this.emitFile({ type: 'asset', fileName: 'precache-manifest.json', source: JSON.stringify({ version, files }) })
  },
})

export default defineConfig({
  plugins: [react(), precacheManifest()],
  resolve: {
    extensions: ['.js', '.jsx', '.json'],
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    host: '0.0.0.0',
    port: 8548,
    proxy: {
      '/api': {
        target: 'http://localhost:8547',
        changeOrigin: true,
      }
    }
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom', 'react-router-dom'],
          'mui-vendor': ['@mui/material', '@mui/icons-material'],
        }
      }
    }
  }
})

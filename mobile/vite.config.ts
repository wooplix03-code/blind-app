import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import JavaScriptObfuscator from 'javascript-obfuscator'

function wezeyObfuscatorPlugin() {
  return {
    name: 'wezey-js-obfuscator',
    apply: 'build' as const,
    renderChunk(code: string, chunk: { fileName: string }) {
      if (!chunk.fileName.endsWith('.js')) return null
      const result = JavaScriptObfuscator.obfuscate(code, {
        compact: true,
        controlFlowFlattening: false,
        deadCodeInjection: false,
        disableConsoleOutput: true,
        identifierNamesGenerator: 'hexadecimal',
        renameGlobals: false,
        selfDefending: false,
        stringArray: true,
        stringArrayEncoding: ['base64'],
        stringArrayThreshold: 0.75,
      })
      return { code: result.getObfuscatedCode(), map: null }
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), wezeyObfuscatorPlugin()],
  build: {
    sourcemap: false,
  },
  server: {
    port: 3000,
    host: true,
    allowedHosts: true,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
      '/storage': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  },
})

import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'
import process from 'node:process'
import { resolveApiBaseUrl } from './config/api.js'

const projectRoot = fileURLToPath(new URL('.', import.meta.url))

export default defineConfig(({ command, mode }) => {
  const production = command === 'build'
  // Build hanya menerima override proses/Docker, bukan alamat development dari file .env*.
  const configured = production
    ? process.env.VITE_API_BASE_URL
    : loadEnv(mode, projectRoot, 'VITE_API_BASE_URL').VITE_API_BASE_URL
  const apiBaseURL = resolveApiBaseUrl(configured, { production })

  return {
    define: { 'import.meta.env.VITE_API_BASE_URL': JSON.stringify(apiBaseURL) },
    plugins: [react(), tailwindcss()],
    optimizeDeps: { include: ['@radix-ui/react-dialog', '@radix-ui/react-popover', '@radix-ui/react-select'] },
    resolve: {
      dedupe: ['@radix-ui/react-focus-scope', '@radix-ui/react-dismissable-layer'],
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
  }
})

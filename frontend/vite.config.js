import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  optimizeDeps: { include: ['@radix-ui/react-dialog', '@radix-ui/react-popover', '@radix-ui/react-select'] },
  resolve: {
    dedupe: ['@radix-ui/react-focus-scope', '@radix-ui/react-dismissable-layer'],
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})

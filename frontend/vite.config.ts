import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { fileURLToPath, URL } from 'node:url'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    {
      name: 'print-vite-urls-only',
      configureServer(server) {
        server.printUrls = () => {
          const urls = server.resolvedUrls
          if (!urls) return
          for (const url of urls.local) {
            console.info(`INFO:     Local  :   ${url}`)
            console.info(`INFO:     Test UI:   ${url}?page=session-test`)
          }
          for (const [index, url] of urls.network.entries()) {
            const interfaceName = urls.networkInterfaceNames?.[index]
            const suffix = interfaceName ? `  ${interfaceName}` : ''
            console.info(`INFO:     Network:   ${url}${suffix}`)
          }
        }
      },
    },
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})

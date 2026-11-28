import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import {
  assertNoPortCollision,
  getRuntimePorts,
  proxyTargetForPort,
} from './config/ports.js'

// https://vite.dev/config/
const ports = getRuntimePorts(process.env)
assertNoPortCollision([
  { name: 'VITE_PORT', port: ports.vitePort },
  { name: 'API_PORT', port: ports.apiPort },
])

export default defineConfig({
  plugins: [react()],
  server: {
    host: ports.host,
    port: ports.vitePort,
    strictPort: true,
    proxy: {
      '/api': {
        target: proxyTargetForPort(ports.host, ports.apiPort),
        changeOrigin: false,
      },
    },
  },
  preview: {
    host: ports.host,
    port: ports.previewPort,
    strictPort: true,
  },
})

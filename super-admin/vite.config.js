import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// PHP backend ka address. Aapka server kisi aur port par ho to sirf yahi line badlo.
const BACKEND = 'http://127.0.0.1:8001'

// /api (calls) aur /uploads (profile photos) Vite khud PHP ko bhej deta hai.
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': { target: BACKEND, changeOrigin: true },
      '/uploads': { target: BACKEND, changeOrigin: true },
    },
  },
})

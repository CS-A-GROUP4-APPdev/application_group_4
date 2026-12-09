import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // The React app calls /api/... on its own address and Vite forwards it to Django.
    // One address means the login cookie "just works" (no CORS) and a phone only needs port 5173.
    // Leave changeOrigin off: Django's CSRF check compares the browser's Origin with the Host header.
    proxy: { '/api': 'http://127.0.0.1:8000' },
  },
})

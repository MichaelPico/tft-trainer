import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// assets/ is served at the site root: assets/items/X.webp -> /items/X.webp
export default defineConfig({
  plugins: [react(), tailwindcss()],
  publicDir: 'assets',
})

import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

declare const process: { env: Record<string, string | undefined> } // no @types/node needed

// assets/ is served at the site root: assets/items/X.webp -> /items/X.webp
// BASE_PATH: the site's folder when not served at the domain root (GitHub Pages: /<repo>/).
export default defineConfig({
  base: process.env.BASE_PATH ?? '/',
  plugins: [react(), tailwindcss()],
  publicDir: 'assets',
})

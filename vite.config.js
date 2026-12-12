import { defineConfig } from 'vite'
export default defineConfig({
  base: './',
  server: { fs: { deny: ['**/study/**', '**/.venv/**', '**/.git/**', '**/.env*'] } },
  build: { copyPublicDir: false, target: 'es2022', chunkSizeWarningLimit: 800 }
})

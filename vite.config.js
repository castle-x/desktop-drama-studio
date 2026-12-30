import tailwind from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
// 工作台界面打包到 web/，由 serve.py 提供。XP 桌面在 src/，不打包。
export default defineConfig({
  root: 'studio',
  base: './',
  plugins: [react(), tailwind()],
  build: { outDir: '../web', emptyOutDir: true, chunkSizeWarningLimit: 1000 },
})

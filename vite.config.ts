import { defineConfig } from 'vite'

export default defineConfig({
  base: '/isocats/',
  cacheDir: '.vite-cache',
  build: {
    chunkSizeWarningLimit: 550,
  },
})
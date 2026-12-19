import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// مسیر نسبی ('./') برای GitHub Pages در هر نام مخزنی درست کار می‌کند.
export default defineConfig({
  base: process.env.VITE_BASE ?? './',
  plugins: [react()],
  // FFmpeg.wasm با worker خودش کار می‌کند و نباید پیش‌بسته‌بندی شود
  optimizeDeps: { exclude: ['@ffmpeg/ffmpeg', '@ffmpeg/util'] },
  build: {
    rollupOptions: {
      output: {
        manualChunks: (id) => (id.includes('node_modules/konva') || id.includes('react-konva') ? 'konva' : id.includes('node_modules/pdf-lib') ? 'pdf-lib' : id.includes('pdfjs-dist') && !id.includes('worker') ? 'pdfjs' : undefined),
      },
    },
  },
});

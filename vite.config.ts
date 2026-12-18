import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// مسیر نسبی ('./') برای GitHub Pages در هر نام مخزنی درست کار می‌کند.
export default defineConfig({
  base: process.env.VITE_BASE ?? './',
  plugins: [react()],
});

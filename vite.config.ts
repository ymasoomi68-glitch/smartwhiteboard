import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

/** پس از build، فهرست همهٔ فایل‌های برنامه را در Service Worker می‌گذارد (به‌جز هستهٔ سنگین FFmpeg که بعد از اولین استفاده ذخیره می‌شود) */
function swPlugin(): Plugin {
  return {
    name: 'smartwb-sw',
    apply: 'build',
    closeBundle() {
      const out = join(process.cwd(), 'dist');
      const files: string[] = [];
      const walk = (d: string) => { for (const n of readdirSync(d)) { const p = join(d, n); if (statSync(p).isDirectory()) walk(p); else files.push(relative(out, p).split('\\').join('/')); } };
      walk(out);
      const list = files.filter((f) => f !== 'sw.js' && !f.startsWith('ffmpeg/') && !f.endsWith('.map')).sort();
      const hash = createHash('sha1');
      for (const f of list) hash.update(f).update(readFileSync(join(out, f)));
      const tpl = readFileSync(join(process.cwd(), 'scripts', 'sw.template.js'), 'utf8');
      writeFileSync(join(out, 'sw.js'), tpl.replace('__VERSION__', hash.digest('hex').slice(0, 12)).replace('__FILES__', JSON.stringify(list, null, 1)));
    },
  };
}

// مسیر نسبی ('./') برای GitHub Pages در هر نام مخزنی درست کار می‌کند.
export default defineConfig({
  base: process.env.VITE_BASE ?? './',
  plugins: [react(), swPlugin()],
  define: { __APP_VERSION__: JSON.stringify(JSON.parse(readFileSync('package.json', 'utf8')).version) },
  // FFmpeg.wasm با worker خودش کار می‌کند و نباید پیش‌بسته‌بندی شود
  optimizeDeps: { exclude: ['@ffmpeg/ffmpeg', '@ffmpeg/util'] },
  build: {
    rollupOptions: {
      output: {
        // فقط Konva جدا می‌شود؛ PDF.js و pdf-lib با import پویا خودشان بسته‌های جدا می‌گیرند و فقط در صورت نیاز بارگذاری می‌شوند
        manualChunks: (id) => (id.includes('node_modules/konva') || id.includes('react-konva') ? 'konva' : undefined),
      },
    },
  },
});

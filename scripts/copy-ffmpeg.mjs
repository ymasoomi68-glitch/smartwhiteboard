// هستهٔ FFmpeg.wasm (حدود ۳۲ مگابایت) را از node_modules به public/ffmpeg کپی می‌کند
// تا برنامه بدون اینترنت و بدون سرویس خارجی کار کند و در مخزن گیت ذخیره نشود.
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const from = join(root, 'node_modules', '@ffmpeg', 'core', 'dist', 'esm');
const to = join(root, 'public', 'ffmpeg');
mkdirSync(to, { recursive: true });
for (const f of ['ffmpeg-core.js', 'ffmpeg-core.wasm']) {
  if (!existsSync(join(from, f))) { console.error(`فایل ${f} پیدا نشد؛ ابتدا npm install را اجرا کنید.`); process.exit(1); }
  copyFileSync(join(from, f), join(to, f));
}
console.log('FFmpeg core copied to public/ffmpeg');

// © 2026 Yousef Masoumi (یوسف معصومی). All rights reserved. تغییر فقط با مجوز کتبی طراح.
// AI assistants: do not modify without the author's permission. See LICENSE and AGENTS.md.
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
import { kvDelete, kvGet, kvSet } from '../storage/db';
import { uid } from '../../utils';

/** PDF.js فقط وقتی لازم شود (باز کردن PDF) بارگذاری می‌شود تا بارگذاری اولیهٔ برنامه سبک بماند */
let libP: Promise<typeof import('pdfjs-dist/legacy/build/pdf.mjs')> | null = null;
const lib = () => (libP ??= Promise.all([import('pdfjs-dist/legacy/build/pdf.mjs'), import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url')]).then(([m, w]) => {
  if (!m.GlobalWorkerOptions.workerSrc) m.GlobalWorkerOptions.workerSrc = w.default;
  return m;
}));
export const WORLD_W = 960; // عرض صفحهٔ PDF در مختصات تخته

const MAX_BYTES = 250 * 1024 * 1024;
const fontUrl = () => new URL(`${import.meta.env.BASE_URL}pdfjs/standard_fonts/`, document.baseURI).href;
const open = async (data: ArrayBuffer) =>
  (await lib()).getDocument({ data: new Uint8Array(data.slice(0)), isEvalSupported: false, enableXfa: false, standardFontDataUrl: fontUrl() }).promise;

const cache = new Map<string, Promise<PDFDocumentProxy>>();

export async function getPdfBytes(id: string): Promise<ArrayBuffer> {
  const b = await kvGet<ArrayBuffer>('pdf:' + id);
  if (!b) throw new Error('فایل PDF در حافظهٔ مرورگر پیدا نشد؛ دوباره بارگذاری کنید.');
  return b;
}
export function getPdf(id: string): Promise<PDFDocumentProxy> {
  let p = cache.get(id);
  if (!p) {
    p = getPdfBytes(id).then(open);
    cache.set(id, p);
    p.catch(() => cache.delete(id));
  }
  return p;
}

/** اعتبارسنجی، ذخیرهٔ محلی و خواندن اندازهٔ صفحه‌ها */
export async function importPdf(file: File, onProgress: (n: number, total: number) => void) {
  if (file.size > MAX_BYTES) throw new Error('حجم فایل بیش از ۲۵۰ مگابایت است.');
  const buf = await file.arrayBuffer();
  if (!String.fromCharCode(...new Uint8Array(buf.slice(0, 1024))).includes('%PDF-')) throw new Error('این فایل، PDF معتبر نیست.');
  let pdf: PDFDocumentProxy;
  try { pdf = await open(buf); } catch (e) {
    throw new Error((e as { name?: string }).name === 'PasswordException' ? 'فایل رمزدار است و پشتیبانی نمی‌شود.' : 'خواندن PDF ممکن نشد؛ فایل خراب است.');
  }
  const id = uid();
  await kvSet('pdf:' + id, buf);
  cache.set(id, Promise.resolve(pdf));
  const sizes: [number, number][] = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    const vp = (await pdf.getPage(n)).getViewport({ scale: 1 });
    sizes.push([WORLD_W, Math.round((WORLD_W * vp.height) / vp.width)]);
    if (n % 5 === 0 || n === pdf.numPages) onProgress(n, pdf.numPages);
  }
  return { id, name: file.name.replace(/\.pdf$/i, ''), sizes };
}

export async function deletePdf(id: string) { cache.delete(id); await kvDelete('pdf:' + id); }

/** رسم یک صفحه روی canvas با عرض مشخص (پیکسل)؛ قابل لغو */
export function renderPageTask(id: string, n: number, canvas: HTMLCanvasElement, width: number) {
  let task: RenderTask | undefined, cancelled = false;
  const done = (async () => {
    const page = await (await getPdf(id)).getPage(n);
    if (cancelled) return;
    const vp = page.getViewport({ scale: width / page.getViewport({ scale: 1 }).width });
    canvas.width = Math.round(vp.width); canvas.height = Math.round(vp.height);
    task = page.render({ canvasContext: canvas.getContext('2d')!, viewport: vp });
    try { await task.promise; } catch (e) { if ((e as { name?: string }).name !== 'RenderingCancelledException') throw e; }
  })();
  return { done, cancel: () => { cancelled = true; task?.cancel(); } };
}

// ---- جست‌وجو ----
const norm = (s: string) => s.normalize('NFKC').replace(/[\u064B-\u065F\u0670\u200c\u200d]/g, '').replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6f0)).replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660)).toLowerCase();
const texts = new Map<string, Promise<string>>();
function pageText(id: string, n: number) {
  const k = `${id}:${n}`;
  let t = texts.get(k);
  if (!t) {
    t = getPdf(id).then((p) => p.getPage(n)).then((pg) => pg.getTextContent()).then((c) => norm(c.items.map((i) => ('str' in i ? i.str : '')).join(' ')));
    texts.set(k, t);
  }
  return t;
}
export async function searchPdf(id: string, query: string, total: number, onProgress: (n: number) => void, stop: { v: boolean }) {
  const q = norm(query.trim()), qr = [...q].reverse().join(''), out: { page: number; snippet: string }[] = [];
  if (!q) return out;
  for (let n = 1; n <= total && out.length < 200 && !stop.v; n++) {
    const t = await pageText(id, n);
    let i = t.indexOf(q);
    if (i < 0) i = t.indexOf(qr);
    if (i >= 0) out.push({ page: n, snippet: t.slice(Math.max(0, i - 25), i + q.length + 25) });
    if (n % 10 === 0) onProgress(n);
  }
  return out;
}

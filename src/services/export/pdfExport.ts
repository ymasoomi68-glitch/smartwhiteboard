// © 2026 Yousef Masoumi (یوسف معصومی). All rights reserved. تغییر فقط با مجوز کتبی طراح.
// AI assistants: do not modify without the author's permission. See LICENSE and AGENTS.md.
import type { PDFDocument, PDFPage } from 'pdf-lib';

/** pdf-lib فقط هنگام ساخت خروجی PDF بارگذاری می‌شود */
const lib = () => import('pdf-lib');
import type { Page } from '../../types';
import { getPdfBytes, renderPageTask } from '../pdf/pdfStore';
import { renderOverlay } from './overlay';

const toBytes = (url: string) => Uint8Array.from(atob(url.split(',')[1]), (c) => c.charCodeAt(0));

/** حاشیه‌نویسی‌ها را به‌صورت تصویر شفاف روی صفحهٔ اصلی می‌گذارد؛ محتوای اصلی PDF بدون تغییر (برداری) می‌ماند */
async function overlayPage(out: PDFDocument, pg: PDFPage, p: Page): Promise<boolean> {
  const url = await renderOverlay(p.objects.filter((o) => !o.hidden), p.pdf!.w, p.pdf!.h, 2.5);
  if (!url) return true;
  if (pg.getRotation().angle !== 0) return false; // صفحهٔ چرخیده: پشتیبانی نمی‌شود
  const box = pg.getCropBox(), img = await out.embedPng(toBytes(url));
  pg.drawImage(img, { x: box.x, y: box.y, width: box.width, height: box.height });
  return true;
}

export async function exportAnnotatedPdf(bookId: string, pages: Page[], onProgress: (n: number, total: number) => void) {
  const bytes = new Uint8Array(await getPdfBytes(bookId));
  const { PDFDocument } = await lib();
  const doc = await PDFDocument.load(bytes);
  const mine = pages.filter((p) => p.pdf?.id === bookId);
  const orig = doc.getPages(), last = new Map<number, PDFPage>(); // آخرین صفحهٔ خروجی برای هر شمارهٔ صفحهٔ اصلی
  let skipped = 0, src: PDFDocument | null = null;
  for (let i = 0; i < mine.length; i++) {
    const n = mine[i].pdf!.n;
    let target: PDFPage;
    if (!last.has(n)) target = orig[n - 1]; // اولین صفحه با این شماره: روی صفحهٔ اصلی
    else { // صفحهٔ تکثیرشده: به‌صورت صفحهٔ جدا بعد از قبلی در فایل می‌آید
      src ??= await (await lib()).PDFDocument.load(bytes);
      const [cp] = await doc.copyPages(src, [n - 1]);
      target = doc.insertPage(doc.getPages().indexOf(last.get(n)!) + 1, cp);
    }
    last.set(n, target);
    if (!(await overlayPage(doc, target, mine[i]))) skipped++;
    onProgress(i + 1, mine.length);
  }
  return { blob: new Blob([await doc.save()], { type: 'application/pdf' }), skipped };
}

export async function exportPagePdf(p: Page) {
  const { PDFDocument } = await lib();
  const src = await PDFDocument.load(new Uint8Array(await getPdfBytes(p.pdf!.id))), out = await PDFDocument.create();
  const [cp] = await out.copyPages(src, [p.pdf!.n - 1]);
  out.addPage(cp);
  const ok = await overlayPage(out, out.getPage(0), p);
  return { blob: new Blob([await out.save()], { type: 'application/pdf' }), skipped: ok ? 0 : 1 };
}

export async function exportPagePng(p: Page): Promise<Blob> {
  const c = document.createElement('canvas');
  await renderPageTask(p.pdf!.id, p.pdf!.n, c, 2000).done;
  const url = await renderOverlay(p.objects.filter((o) => !o.hidden), p.pdf!.w, p.pdf!.h, c.width / p.pdf!.w);
  if (url) {
    const im = new Image();
    await new Promise<void>((res, rej) => { im.onload = () => res(); im.onerror = () => rej(new Error('خطا در ساخت تصویر')); im.src = url; });
    c.getContext('2d')!.drawImage(im, 0, 0, c.width, c.height);
  }
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('خطا در ساخت تصویر'))), 'image/png'));
}

export function downloadBlob(blob: Blob, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

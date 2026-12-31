// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Blob as NBlob, File as NFile } from 'node:buffer';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { PDFDocument } from 'pdf-lib';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';

// این آزمون‌ها به بستهٔ canvas (برای Konva در jsdom) نیاز دارند؛ بدون آن رد می‌شوند.
const hasCanvas = (() => { try { createRequire(import.meta.url).resolve('canvas'); return true; } catch { return false; } })();
const FIX = join(process.cwd(), 'tests/fixtures');

vi.mock('../src/features/video-export/converter', async (orig) => {
  const real = await orig<typeof import('../src/features/video-export/converter')>();
  class Fake { inName = 'in.webm'; onTime?: (s: number) => void; async load() {} cancel() {} dispose() {} async run() { this.onTime?.(1); return new Uint8Array(readFileSync(join(process.cwd(), 'tests/fixtures/sample.mp4'))); } }
  return { ...real, ShadConverter: Fake };
});

type G = Record<string, unknown>;
let root: Root | null = null, el: HTMLElement, errors: string[] = [];
const wait = (ms: number) => act(async () => { await new Promise((r) => setTimeout(r, ms)); });
const q = (s: string) => el.querySelector(s) as HTMLElement | null;
const btn = (t: string) => [...el.querySelectorAll('button')].find((b) => b.textContent?.includes(t) || b.getAttribute('aria-label')?.includes(t)) as HTMLButtonElement;
const click = (t: string) => act(async () => { const b = btn(t); if (!b) throw new Error('دکمه پیدا نشد: ' + t); b.click(); });

async function mount() {
  const { kvClear } = await import('../src/services/storage/db'); await kvClear();
  document.body.innerHTML = ''; el = document.createElement('div'); document.body.appendChild(el);
  const { default: App } = await import('../src/App');
  await act(async () => { root = createRoot(el); root.render(<App />); }); await wait(400);
}
beforeAll(() => {
  const g = globalThis as G; g.Blob = NBlob; g.File = NFile; g.IS_REACT_ACT_ENVIRONMENT = true;
  g.ResizeObserver = class { observe() {} disconnect() {} unobserve() {} }; g.IntersectionObserver = class { observe() {} disconnect() {} unobserve() {} };
  (URL as unknown as G).createObjectURL = () => 'blob:test'; (URL as unknown as G).revokeObjectURL = () => undefined;
  (window as unknown as G).confirm = () => true;
  const orig = console.error; console.error = (...a: unknown[]) => { const m = a.map(String).join(' '); if (!/not wrapped in act|Not implemented: navigation|standard_fonts/.test(m)) errors.push(m.slice(0, 200)); void orig; };
});
afterEach(async () => { await act(async () => { root?.unmount(); }); root = null; });

describe.skipIf(!hasCanvas)('رابط کاربری (jsdom + canvas)', () => {
  test('برنامه بالا می‌آید، همهٔ ابزارها و ۲۳ ابزارِ «ابزار ریاضی» بدون خطا باز می‌شوند', async () => {
    errors = []; await mount();
    expect(q('input[aria-label="نام تخته"]')).not.toBeNull();
    for (const l of ['انتخاب', 'ماژیک', 'پاک‌کن', 'متن', 'شکل‌ها', 'جابه‌جایی', 'قلم']) await click(l);
    await click('ابزار ریاضی'); await wait(100);
    const press = async (sel: string) => { const b = q(sel) as HTMLElement; expect(b).not.toBeNull(); await act(async () => { b.click(); }); };
    const cats = [...document.querySelectorAll('[data-cat]')].map((b) => b.getAttribute('data-cat')!);
    let opened = 0;
    for (const g of cats) {
      await press(`[data-cat="${g}"]`);
      const ids = [...document.querySelectorAll('[data-tool]')].map((b) => b.getAttribute('data-tool')!);
      if (!ids.length) { opened++; await press('button[aria-label="برگشت"]'); continue; } // دستهٔ تک‌ابزار
      for (const id of ids) { await press(`[data-tool="${id}"]`); opened++; await press('button[aria-label="برگشت"]'); }
      await press('button[aria-label="برگشت"]');
    }
    await press(`[data-cat="هندسه"]`); await press('[data-tool]');
    await click('قرار دادن روی تخته');
    expect(opened).toBeGreaterThan(20); expect(errors).toEqual([]);
  });

  test('پروژه‌ها، پشتیبان‌گیری، رد فایل خراب و بازیابی از طریق رابط', async () => {
    errors = []; await mount();
    const made: Blob[] = []; (URL as unknown as G).createObjectURL = (b: Blob) => { made.push(b); return 'blob:t'; };
    await click('تنظیمات، پروژه‌ها'); await wait(200);
    const items = () => [...el.querySelectorAll('section[aria-label="تنظیمات"] li')];
    await click('پروژهٔ جدید'); await wait(400); expect(items().length).toBe(2);
    await click('افزودن صفحه'); await wait(900); expect(el.textContent).toContain('۲ از ۲');
    const open = (n: string) => [...el.querySelectorAll('section[aria-label="تنظیمات"] li button')].find((b) => b.textContent?.includes(n) && !b.getAttribute('aria-label')) as HTMLButtonElement;
    await act(async () => { open('تخته بدون نام').click(); }); await wait(400); expect(el.textContent).toContain('۱ از ۱');
    await act(async () => { open('پروژهٔ جدید').click(); }); await wait(400); expect(el.textContent).toContain('۲ از ۲');
    await act(async () => { q('[role=tab]:nth-child(2)')!.click(); }); await click('ساخت و دانلود'); await wait(600);
    const backup = made[made.length - 1]; expect(backup.size).toBeGreaterThan(200);
    const choose = async (b: Blob) => { const i = q('input[type=file][accept=".swb"]') as HTMLInputElement; Object.defineProperty(i, 'files', { value: [new File([b], 'b.swb')], configurable: true }); await act(async () => { i.dispatchEvent(new Event('change', { bubbles: true })); }); await wait(400); };
    await choose(backup.slice(0, backup.size - 50));
    expect(q('section[aria-label="تنظیمات"] [role=status]')?.textContent).toMatch(/ناقص|خراب/);
    await choose(backup); await click('بازیابی'); await wait(700);
    await act(async () => { q('[role=tab]:nth-child(1)')!.click(); }); await wait(200);
    expect(items().length).toBe(4); expect(errors).toEqual([]);
  });

  test('بارگذاری PDF و فرایند «آماده‌سازی برای شاد» (با مبدل شبیه‌سازی‌شده)', async () => {
    errors = []; await mount();
    pdfjs.GlobalWorkerOptions.workerSrc = pathToFileURL(join(process.cwd(), 'node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs')).href;
    const d = await PDFDocument.create(); d.addPage([595, 842]); d.addPage([595, 842]); d.addPage([842, 595]);
    await click('کتاب PDF');
    const input = q('input[type=file][accept*="pdf"]') as HTMLInputElement;
    Object.defineProperty(input, 'files', { value: [new File([await d.save()], 'ریاضی پنجم.pdf', { type: 'application/pdf' })], configurable: true });
    await act(async () => { input.dispatchEvent(new Event('change', { bubbles: true })); }); await wait(1500);
    expect(el.textContent).toContain('ریاضی پنجم'); expect(el.textContent).toContain('از ۳');
    // ضبط ذخیره‌شده → تبدیل برای شاد
    const { saveRecording, listRecordings } = await import('../src/services/recording/videoStore');
    const web = new Blob([readFileSync(join(FIX, 'sample.webm'))], { type: 'video/webm' });
    await saveRecording(web, { id: 'src1', name: 'درس کسر', mime: 'video/webm', size: web.size, duration: 3, createdAt: Date.now(), w: 320, h: 180 });
    await click('ضبط تدریس'); await wait(200);
    await act(async () => { (q('[role=tab]:nth-child(2)') as HTMLButtonElement).click(); }); await wait(300);
    await click('درس کسر'); await click('آماده‌سازی برای شاد'); await wait(300);
    await click('شروع تبدیل'); await wait(700);
    const items = await listRecordings();
    expect(q('[role=dialog]')!.textContent).toContain('آماده شد'); expect(items.map((i) => i.mime).sort()).toEqual(['video/mp4', 'video/webm']);
    expect(errors).toEqual([]);
  });
});

// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { Blob as NBlob, File as NFile } from 'node:buffer';
import { beforeAll, expect, test } from 'vitest';

beforeAll(() => { (globalThis as { Blob: unknown }).Blob = NBlob; (globalThis as { File: unknown }).File = NFile; });
const asFile = (b: Blob) => new File([b], 'b.swb');
const pdfBuf = () => new TextEncoder().encode('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF').buffer;

test('دادهٔ قدیمی به پروژه تبدیل می‌شود؛ حذف پروژه، PDF مشترک را نگه می‌دارد', async () => {
  const { kvGet, kvSet } = await import('../src/services/storage/db');
  const P = await import('../src/services/storage/projects');
  const { newPage } = await import('../src/utils');
  await kvSet('doc', { name: 'قدیمی', current: 0, pages: [newPage('p1')] });
  const a = await P.loadInitial();
  expect(a.doc.name).toBe('قدیمی'); expect(await kvGet('doc')).toBeUndefined();
  await kvSet('pdf:B1', pdfBuf());
  const book = { id: 'B1', name: 'ریاضی', pages: 1 };
  await P.saveProject(a.id, { ...a.doc, books: [book] });
  const b = await P.createProject('دومی'); await P.saveProject(b.id, { ...b.doc, books: [book] });
  await P.deleteProject(a.id); expect(await kvGet('pdf:B1')).toBeDefined();
  await P.deleteProject(b.id); expect(await kvGet('pdf:B1')).toBeUndefined();
});

test('پشتیبان: رفت‌وبرگشت، ادغام/جایگزینی، رد فایل ناقص و پاک‌سازی کامل', async () => {
  const { kvClear, kvGet, kvSet, kvKeys } = await import('../src/services/storage/db');
  const P = await import('../src/services/storage/projects');
  const B = await import('../src/services/storage/backup');
  const { saveRecording } = await import('../src/services/recording/videoStore');
  const { wipeAll } = await import('../src/services/storage/usage');
  const { newPage } = await import('../src/utils');
  await kvClear();
  const p1 = await P.createProject('پروژهٔ یک'), p2 = await P.createProject('پروژهٔ دو');
  await kvSet('pdf:K1', pdfBuf());
  await P.saveProject(p1.id, { ...p1.doc, books: [{ id: 'K1', name: 'کتاب', pages: 1 }], pages: [{ ...newPage('صفحه'), objects: [{ id: 't', type: 'text', text: 'سلام', fontSize: 30, family: 'Vazirmatn', bold: false, italic: false, color: '#112233', x: 1, y: 2, rotation: 0, scaleX: 1, scaleY: 1 }] }] });
  const vid = new Blob([new Uint8Array(5000).fill(7)], { type: 'video/mp4' });
  await saveRecording(vid, { id: 'R1', name: 'ضبط', mime: 'video/mp4', size: vid.size, duration: 12, createdAt: 1, w: 1280, h: 720 });
  const blob = await B.createBackup({ ids: [p1.id, p2.id], pdfs: true, recs: true, settings: true }, () => undefined);
  const file = asFile(blob), parsed = await B.inspectBackup(file);
  expect(parsed.manifest.projects.length).toBe(2); expect(parsed.manifest.recordings.length).toBe(1);
  await expect(B.inspectBackup(asFile(blob.slice(0, blob.size - 100)))).rejects.toThrow(/ناقص|خراب/);
  await expect(B.inspectBackup(new File([new TextEncoder().encode('NOTMYFILE-------------------------')], 'x.swb'))).rejects.toThrow(/نیست/);
  expect((await B.restoreBackup(file, parsed, 'merge', true, () => undefined)).projects).toBe(2);
  expect((await P.listProjects()).length).toBe(4);
  const r = await B.restoreBackup(file, parsed, 'replace', true, () => undefined);
  expect((await P.listProjects()).length).toBe(2); expect(r.currentId).toBeTruthy();
  expect(await kvGet('pdf:K1')).toBeDefined(); expect(await kvGet('rec:R1')).toBeDefined();
  expect((await P.loadProject(p1.id))!.pages[0].objects[0]).toMatchObject({ type: 'text', text: 'سلام' });
  await wipeAll(); expect((await kvKeys()).length).toBe(0);
});

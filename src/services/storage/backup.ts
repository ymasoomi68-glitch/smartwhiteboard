// © 2026 Yousef Masoumi (یوسف معصومی). All rights reserved. تغییر فقط با مجوز کتبی طراح.
// AI assistants: do not modify without the author's permission. See LICENSE and AGENTS.md.
import { kvDelete, kvGet, kvKeys, kvSet } from './db';
import { listProjects, loadProject, saveProject, setCurrentProject } from './projects';
import { sanitizeDoc } from './sanitize';
import { saveRecording, type RecMeta } from '../recording/videoStore';
import { uid } from '../../utils';
import type { Doc } from '../../types';

/* فایل پشتیبان (.swb): ‎SMARTWB1 ‎+ طول مانیفست (۴ بایت) ‎+ مانیفست JSON ‎+ دادهٔ خام PDFها و ویدئوها.
   همهٔ مقدارها فقط «داده» هستند و هیچ‌چیز اجرا نمی‌شود. */
const MAGIC = 'SMARTWB1';
export const BACKUP_EXT = 'swb';
const SETTINGS_KEYS = ['rec-settings', 'shad-options', 'tool-cfgs', 'magic-samples-v2'] as const;

interface PdfEntry { id: string; name: string; offset: number; size: number }
interface RecEntry { meta: RecMeta; offset: number; size: number }
export interface Manifest {
  format: 'smart-whiteboard-backup'; version: 1; createdAt: number;
  projects: { id: string; name: string; doc: Doc }[]; pdfs: PdfEntry[]; recordings: RecEntry[];
  settings: Record<string, unknown> | null;
}
export interface Parsed { manifest: Manifest; base: number; fileSize: number }
export interface BackupOptions { ids: string[]; pdfs: boolean; recs: boolean; settings: boolean }
export interface RestoreResult { projects: number; pdfs: number; recordings: number; skipped: string[]; currentId: string | null }

const u32 = (n: number) => { const b = new ArrayBuffer(4); new DataView(b).setUint32(0, n, false); return b; };
const readBuf = (b: Blob): Promise<ArrayBuffer> => (typeof b.arrayBuffer === 'function' ? b.arrayBuffer() : new Promise<ArrayBuffer>((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result as ArrayBuffer); r.onerror = () => rej(r.error); r.readAsArrayBuffer(b); }));
const isPdf = (b: ArrayBuffer) => String.fromCharCode(...new Uint8Array(b.slice(0, 1024))).includes('%PDF-');

export async function createBackup(o: BackupOptions, progress: (m: string) => void): Promise<Blob> {
  const parts: BlobPart[] = [];
  let off = 0;
  const projects: Manifest['projects'] = [], pdfNames = new Map<string, string>();
  for (const id of o.ids) {
    const doc = await loadProject(id);
    if (!doc) continue;
    projects.push({ id, name: doc.name, doc });
    doc.books?.forEach((b) => pdfNames.set(b.id, b.name));
  }
  const pdfs: PdfEntry[] = [];
  if (o.pdfs) for (const [id, name] of pdfNames) {
    progress(`در حال افزودن کتاب «${name}»…`);
    const buf = await kvGet<ArrayBuffer>('pdf:' + id);
    if (!buf) continue;
    pdfs.push({ id, name, offset: off, size: buf.byteLength }); parts.push(buf); off += buf.byteLength;
  }
  const recordings: RecEntry[] = [];
  if (o.recs) for (const meta of (await kvGet<RecMeta[]>('rec-index')) ?? []) {
    progress(`در حال افزودن ویدئوی «${meta.name}»…`);
    const blob = await kvGet<Blob>('rec:' + meta.id);
    if (!blob || !blob.size) continue;
    recordings.push({ meta, offset: off, size: blob.size }); parts.push(blob); off += blob.size;
  }
  let settings: Manifest['settings'] = null;
  if (o.settings) {
    settings = {};
    for (const k of SETTINGS_KEYS) { const v = await kvGet(k); if (v !== undefined) settings[k] = v; }
    try { settings.straighten = localStorage.getItem('smartwb.straighten') === '1'; } catch { /* ignore */ }
  }
  const manifest: Manifest = { format: 'smart-whiteboard-backup', version: 1, createdAt: Date.now(), projects, pdfs, recordings, settings };
  const mj = new TextEncoder().encode(JSON.stringify(manifest));
  progress('در حال ساخت فایل…');
  return new Blob([MAGIC, u32(mj.length), mj, ...parts], { type: 'application/octet-stream' });
}

/** بررسی فایل پشتیبان پیش از هر تغییری در داده‌های فعلی */
export async function inspectBackup(file: File): Promise<Parsed> {
  const bad = (m: string) => new Error(m);
  if (file.size < 16) throw bad('این فایل پشتیبان معتبر نیست.');
  const head = await readBuf(file.slice(0, 12));
  if (String.fromCharCode(...new Uint8Array(head.slice(0, 8))) !== MAGIC) throw bad('این فایل، پشتیبان «تخته مجازی هوشمند» نیست.');
  const len = new DataView(head).getUint32(8, false);
  if (len < 10 || len > 400 * 1024 * 1024 || 12 + len > file.size) throw bad('فایل پشتیبان ناقص یا خراب است.');
  let m: Manifest;
  try { m = JSON.parse(new TextDecoder().decode(await readBuf(file.slice(12, 12 + len)))); } catch { throw bad('فایل پشتیبان ناقص یا خراب است.'); }
  if (!m || m.format !== 'smart-whiteboard-backup' || !Array.isArray(m.projects) || !Array.isArray(m.pdfs) || !Array.isArray(m.recordings)) throw bad('ساختار فایل پشتیبان معتبر نیست.');
  if (m.version !== 1) throw bad('این پشتیبان با نسخهٔ جدیدتری از برنامه ساخته شده است؛ برنامه را به‌روزرسانی کنید.');
  const base = 12 + len;
  let end = 0;
  for (const e of [...m.pdfs, ...m.recordings]) {
    if (!Number.isInteger(e.offset) || !Number.isInteger(e.size) || e.offset < 0 || e.size <= 0) throw bad('ساختار فایل پشتیبان معتبر نیست.');
    end = Math.max(end, e.offset + e.size);
  }
  if (base + end !== file.size) throw bad('فایل پشتیبان ناقص یا خراب است (اندازهٔ فایل با محتوای آن نمی‌خواند).');
  return { manifest: m, base, fileSize: file.size };
}

const MIMES = ['video/mp4', 'video/webm'];
export async function restoreBackup(file: File, p: Parsed, mode: 'merge' | 'replace', withSettings: boolean, progress: (m: string) => void): Promise<RestoreResult> {
  const { manifest: m, base } = p, skipped: string[] = [];
  if (mode === 'replace') {
    for (const k of await kvKeys()) if (k === 'doc' || k === 'projects' || k === 'rec-index' || k === 'current-project' || /^(project|pdf|rec):/.test(k)) await kvDelete(k);
  }
  const have = new Set((await listProjects()).map((x) => x.id));
  let pdfs = 0, recs = 0;
  for (const e of m.pdfs) {
    if (typeof e.id !== 'string') continue;
    progress(`بازیابی کتاب «${String(e.name).slice(0, 60)}»…`);
    if (mode === 'merge' && (await kvGet('pdf:' + e.id))) continue;
    const buf = await readBuf(file.slice(base + e.offset, base + e.offset + e.size));
    if (!isPdf(buf)) { skipped.push(`کتاب «${String(e.name).slice(0, 40)}» PDF معتبر نبود`); continue; }
    await kvSet('pdf:' + e.id, buf); pdfs++;
  }
  const ids: string[] = [];
  for (const pr of m.projects) {
    const doc = sanitizeDoc(pr.doc);
    if (!doc) { skipped.push(`پروژهٔ «${String(pr.name).slice(0, 40)}» معتبر نبود`); continue; }
    let id = typeof pr.id === 'string' && pr.id ? pr.id.slice(0, 64) : uid();
    if (have.has(id)) { id = uid(); doc.name = `${doc.name} (بازیابی‌شده)`; }
    progress(`بازیابی پروژهٔ «${doc.name}»…`);
    await saveProject(id, doc); have.add(id); ids.push(id);
  }
  const known = new Set(((await kvGet<RecMeta[]>('rec-index')) ?? []).map((r) => r.id));
  for (const e of m.recordings) {
    const mt = e.meta;
    if (!mt || typeof mt.id !== 'string' || !MIMES.includes(mt.mime) || known.has(mt.id)) continue;
    progress(`بازیابی ویدئوی «${String(mt.name).slice(0, 60)}»…`);
    const blob = new Blob([file.slice(base + e.offset, base + e.offset + e.size)], { type: mt.mime });
    try {
      await saveRecording(blob, { id: mt.id.slice(0, 64), name: String(mt.name).slice(0, 200), mime: mt.mime, size: blob.size, duration: Number(mt.duration) || 0, createdAt: Number(mt.createdAt) || Date.now(), w: Number(mt.w) || 0, h: Number(mt.h) || 0 });
      recs++;
    } catch { skipped.push(`ویدئوی «${String(mt.name).slice(0, 40)}» ذخیره نشد`); }
  }
  if (withSettings && m.settings && typeof m.settings === 'object') {
    for (const k of SETTINGS_KEYS) { const v = (m.settings as Record<string, unknown>)[k]; if (v && typeof v === 'object' && !Array.isArray(v)) await kvSet(k, v); }
    try { if (typeof m.settings.straighten === 'boolean') localStorage.setItem('smartwb.straighten', m.settings.straighten ? '1' : '0'); } catch { /* ignore */ }
  }
  let currentId: string | null = null;
  if (ids.length && (mode === 'replace' || !(await kvGet<string>('current-project')))) { currentId = ids[0]; await setCurrentProject(currentId); }
  return { projects: ids.length, pdfs, recordings: recs, skipped, currentId };
}

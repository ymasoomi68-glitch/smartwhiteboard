// © 2026 Yousef Masoumi (یوسف معصومی). All rights reserved. تغییر فقط با مجوز کتبی طراح.
// AI assistants: do not modify without the author's permission. See LICENSE and AGENTS.md.
import { BG_LABELS, FONTS, SHAPE_LABELS, type Book, type Doc, type Obj, type Page, type PdfRef } from '../../types';
import { uid } from '../../utils';

/* اعتبارسنجی سخت‌گیرانهٔ پروژه‌های واردشده از فایل پشتیبان: فقط فیلدهای شناخته‌شده و مقدارهای امن پذیرفته می‌شود
   (بدون اجرای محتوا، بدون آدرس بیرونی برای تصویر). */
/* eslint-disable @typescript-eslint/no-explicit-any */
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const num = (v: unknown, d = 0) => (isNum(v) ? v : d);
const str = (v: unknown, max: number, d = '') => (typeof v === 'string' ? v.slice(0, max) : d);
const color = (v: unknown, d: string) => (typeof v === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(v) ? v : d);
const IMG = /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/;
const SHAPES = new Set(Object.keys(SHAPE_LABELS));
const BGS = new Set(Object.keys(BG_LABELS));

function base(o: any) {
  return {
    id: str(o.id, 64) || uid(), x: num(o.x), y: num(o.y), rotation: num(o.rotation), scaleX: num(o.scaleX, 1) || 1, scaleY: num(o.scaleY, 1) || 1,
    ...(o.locked === true ? { locked: true } : {}), ...(isNum(o.step) && o.step > 0 && o.step <= 50 ? { step: Math.round(o.step), ...(o.hidden === true ? { hidden: true } : {}) } : {}), ...(typeof o.groupId === 'string' ? { groupId: o.groupId.slice(0, 64) } : {}),
  };
}
const nums = (a: unknown, max: number): number[] | null => (Array.isArray(a) && a.length <= max && a.every(isNum) ? (a as number[]) : null);

function obj(o: any): Obj | null {
  if (!o || typeof o !== 'object') return null;
  switch (o.type) {
    case 'stroke': {
      const points = nums(o.points, 400000);
      return points && points.length >= 2 ? { ...base(o), type: 'stroke', kind: o.kind === 'marker' ? 'marker' : 'pen', color: color(o.color, '#111827'), width: Math.min(200, Math.max(0.5, num(o.width, 4))), opacity: Math.min(1, Math.max(0, num(o.opacity, 1))), points, ...(o.smooth === true ? { smooth: true } : {}) } : null;
    }
    case 'shape': {
      if (!SHAPES.has(o.shape)) return null;
      const r: any = { ...base(o), type: 'shape', shape: o.shape, dx: num(o.dx), dy: num(o.dy), color: color(o.color, '#111827'), width: Math.min(200, Math.max(0.5, num(o.width, 2))), fill: o.fill === true, sides: Math.min(12, Math.max(3, Math.round(num(o.sides, 5)))) };
      if (typeof o.fillColor === 'string') r.fillColor = color(o.fillColor, '#ffffff');
      for (const k of ['a0', 'sweep', 'cols', 'rows']) if (isNum(o[k])) r[k] = o[k];
      if (o.pts !== undefined) { const p = nums(o.pts, 5000); if (p) r.pts = p; }
      if (o.open === true) r.open = true;
      if (o.ink === true) r.ink = true;
      if (o.anim && ['fold', 'turn', 'move'].includes(o.anim.k)) { const a = nums(o.anim.a, 8); if (a) r.anim = { k: o.anim.k, a }; }
      return r as Obj;
    }
    case 'text':
      return { ...base(o), type: 'text', text: str(o.text, 20000), fontSize: Math.min(400, Math.max(6, num(o.fontSize, 28))), family: FONTS.includes(o.family) ? o.family : 'Vazirmatn', bold: o.bold === true, italic: o.italic === true, color: color(o.color, '#111827'), ...(isNum(o.w) ? { w: o.w } : {}), ...(['left', 'center', 'right'].includes(o.align) ? { align: o.align } : {}), ...(o.ink === true ? { ink: true } : {}) };
    case 'image':
      return typeof o.src === 'string' && o.src.length < 40_000_000 && IMG.test(o.src) ? { ...base(o), type: 'image', src: o.src, w: Math.max(1, num(o.w, 100)), h: Math.max(1, num(o.h, 100)) } : null;
    case 'table': {
      if (!Array.isArray(o.cells) || o.cells.length < 1 || o.cells.length > 50) return null;
      const cells = o.cells.map((r: unknown) => (Array.isArray(r) && r.length >= 1 && r.length <= 50 ? r.map((c) => str(c, 500)) : null));
      return cells.some((r: unknown) => !r) ? null : { ...base(o), type: 'table', cells, cw: Math.max(10, num(o.cw, 120)), ch: Math.max(10, num(o.ch, 48)), color: color(o.color, '#334155') };
    }
    default: return null;
  }
}

function pdfRef(p: any): PdfRef | undefined {
  return p && typeof p.id === 'string' && Number.isInteger(p.n) && p.n >= 1 && isNum(p.w) && p.w > 0 && isNum(p.h) && p.h > 0 ? { id: p.id.slice(0, 64), n: p.n, w: p.w, h: p.h } : undefined;
}

const sheetOf = (s: any) => (s && isNum(s.w) && isNum(s.h) && s.w >= 100 && s.h >= 100 ? { sheet: { w: Math.min(s.w, 20000), h: Math.min(s.h, 20000) } } : {});

export function sanitizeDoc(d: any): Doc | null {
  if (!d || typeof d !== 'object' || !Array.isArray(d.pages) || d.pages.length === 0 || d.pages.length > 3000) return null;
  const pages: Page[] = d.pages.map((p: any): Page => {
    const pdf = pdfRef(p?.pdf);
    return {
      id: str(p?.id, 64) || uid(), name: str(p?.name, 200, 'صفحه'), bg: pdf ? 'pdf' : BGS.has(p?.bg) && p.bg !== 'pdf' ? p.bg : 'white',
      objects: (Array.isArray(p?.objects) ? p.objects.slice(0, 20000) : []).map(obj).filter((o: Obj | null): o is Obj => !!o), ...(pdf ? { pdf } : sheetOf(p?.sheet)),
    };
  });
  const books: Book[] = (Array.isArray(d.books) ? d.books.slice(0, 200) : []).filter((b: any) => b && typeof b.id === 'string').map((b: any) => ({ id: b.id.slice(0, 64), name: str(b.name, 200, 'کتاب'), pages: Math.max(0, Math.round(num(b.pages))) }));
  return { name: str(d.name, 200, 'تخته بدون نام'), pages, current: Math.min(pages.length - 1, Math.max(0, Math.round(num(d.current)))), books };
}

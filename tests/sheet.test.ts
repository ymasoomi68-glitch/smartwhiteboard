import { describe, expect, it } from 'vitest';
import type { Obj, Page } from '../src/types';
import { sanitizeDoc } from '../src/services/storage/sanitize';
import { bookLayout } from '../src/utils/book';
import { withRiders } from '../src/utils/attach';
import { pageBox } from '../src/utils/bounds';
import { LANDSCAPE, PORTRAIT, ensureSheet, orient } from '../src/utils/sheet';

const base = { rotation: 0, scaleX: 1, scaleY: 1 };
const stroke = (id: string, x: number, y: number): Obj => ({ ...base, id, x, y, type: 'stroke', kind: 'pen', color: '#000', width: 4, opacity: 1, points: [0, 0, 40, 20] });
const image: Obj = { ...base, id: 'img', x: 100, y: 100, type: 'image', src: 'data:image/png;base64,AA==', w: 300, h: 200 };
const page = (objects: Obj[]): Page => ({ id: 'p', name: 'p', bg: 'white', objects });

describe('برگهٔ صفحه', () => {
  it('صفحهٔ قدیمی برگه می‌گیرد و چیزی بیرون نمی‌ماند', () => {
    expect(ensureSheet(page([])).sheet).toEqual(PORTRAIT);
    const p = ensureSheet(page([stroke('a', -50, 10), stroke('b', 1500, 1600)]));
    for (const o of p.objects) {
      const b = pageBox(o);
      expect(b.x0).toBeGreaterThanOrEqual(0); expect(b.x1).toBeLessThanOrEqual(p.sheet!.w); expect(b.y1).toBeLessThanOrEqual(p.sheet!.h);
    }
  });
  it('افقی و عمودی؛ نوشته‌ها داخل برگه می‌مانند', () => {
    const p = orient({ ...page([stroke('a', 100, 1200)]), sheet: PORTRAIT }, true);
    expect(p.sheet).toEqual(LANDSCAPE);
    expect(pageBox(p.objects[0]).y1).toBeLessThanOrEqual(LANDSCAPE.h);
  });
  it('اندازهٔ برگه پس از بارگذاری می‌ماند و صفحه‌ها هم‌محور چیده می‌شوند', () => {
    const d = sanitizeDoc({ name: 'x', current: 0, pages: [{ ...page([]), sheet: LANDSCAPE }, { ...page([]), id: 'q', sheet: PORTRAIT }] })!;
    expect(d.pages[0].sheet).toEqual(LANDSCAPE);
    const s = bookLayout(d.pages, 'book:white');
    expect(s[1].top).toBeGreaterThan(LANDSCAPE.h);
    expect(s[0].left + s[0].w / 2).toBe(s[1].left + s[1].w / 2);
  });
  it('فقط نوشته‌های روی تصویر همراهش انتخاب می‌شوند', () => {
    const objs = [stroke('under', 150, 150), image, stroke('on', 150, 150), stroke('off', 600, 600)];
    expect(withRiders(objs, ['img']).sort()).toEqual(['img', 'on']);
    expect(withRiders(objs, ['on'])).toEqual(['on']);
  });
});

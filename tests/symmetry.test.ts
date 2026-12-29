import { describe, expect, test } from 'vitest';
import { SYMMETRY_TOOLS } from '../src/features/symmetry/lessons';
import { frame } from '../src/features/symmetry/play';
import type { Params } from '../src/features/math-kit';
import type { ShapeObj } from '../src/types';
import { sanitizeDoc } from '../src/services/storage/sanitize';

describe('درس‌های تقارن و چندضلعی', () => {
  test('همهٔ حالت‌ها و شکل‌ها ساخته می‌شوند و حرکت‌ها درست تمام می‌شوند', () => {
    let made = 0, rejected: string[] = [];
    for (const t of SYMMETRY_TOOLS.filter((x) => x.gen)) {
      const def: Params = Object.fromEntries(t.fields.map((f) => [f.key, f.def]));
      let cases: Params[] = [def];
      for (const f of t.fields) if (f.type === 'select') cases = cases.flatMap((c) => f.options!.map((o) => ({ ...c, [f.key]: o.v })));
      for (const c of cases) {
        try {
          const g = t.gen!(c);
          made++;
          expect(JSON.stringify(g)).not.toMatch(/null/);
          expect(g.w).toBeGreaterThan(0);
          for (const o of g.objs) {
            expect(!!o.hidden).toBe(!!o.step);
            const s = o as ShapeObj;
            if (s.anim) frame(s.pts!, s.anim, 1).forEach((v, i) => expect(v).toBeCloseTo(s.pts![i], 5));
          }
          const back = sanitizeDoc({ pages: [{ id: 'p', objects: g.objs }] })!.pages[0].objects;
          expect(back.length).toBe(g.objs.length);
          expect(back.filter((o) => o.hidden).length).toBe(g.objs.filter((o) => o.hidden).length);
          expect(back.filter((o) => (o as ShapeObj).anim).length).toBe(g.objs.filter((o) => (o as ShapeObj).anim).length);
        } catch (e) {
          if ((e as Error).name === 'AssertionError') throw e;
          rejected.push((e as Error).message);
        }
      }
    }
    expect(made).toBeGreaterThan(100);
    // تنها پیام‌های مجاز: ترکیب‌های بی‌معنی که با توضیح فارسی رد می‌شوند
    expect([...new Set(rejected)].filter((m) => !/خط تقارن ندارد|چهارضلعی‌هاست/.test(m))).toEqual([]);
  });
  test('پاسخ‌ها مطابق کتاب‌اند', () => {
    const run = (id: string, p: Params) => JSON.stringify(SYMMETRY_TOOLS.find((t) => t.id === id)!.gen!(p));
    expect(run('sym-axial', { mode: 'check', shape: 'rect', line: 'diag' })).toContain('خیر');
    expect(run('sym-axial', { mode: 'check', shape: 'square', line: 'diag' })).toContain('بله');
    expect(run('sym-central', { mode: 'check', shape: 'parallelogram' })).toContain('بله');
    expect(run('sym-central', { mode: 'check', shape: 'equilateral' })).toContain('خیر');
    expect(run('sym-angle', { mode: 'check', a: 30, b: 70, c: 80, d: 0 })).toContain('بله');
    expect(run('sym-angle', { mode: 'check', a: 120, b: 60, c: 60, d: 120 })).toContain('بله');
    expect(run('sym-angle', { mode: 'check', a: 50, b: 50, c: 50, d: 0 })).toContain('خیر');
    expect(run('sym-angle', { mode: 'unknownb', a: 30, b: 90 })).toContain('۱۰۵°');
  });
});

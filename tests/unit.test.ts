import { describe, expect, test } from 'vitest';
import { refine } from '../src/features/drawing/refine';
import { buildArgs, planShad } from '../src/features/video-export/plan';
import { MATH_TOOLS } from '../src/features/registry';
import { sanitizeDoc } from '../src/services/storage/sanitize';

const wave = (W: number, amp: number, periods: number) => Array.from({ length: 41 }, (_, i) => [(i / 40) * W, Math.sin(2 * Math.PI * periods * (i / 40)) * amp * W]).flat();
const line = (W: number, deg = 0) => Array.from({ length: 41 }, (_, i) => { const t = (i / 40) * W, a = (deg * Math.PI) / 180; return [t * Math.cos(a), t * Math.sin(a)]; }).flat();

describe('اصلاح خودکار خط (refine)', () => {
  test('وقتی خاموش است هیچ چیز تغییر نمی‌کند', () => { const w = wave(200, 0.02, 1.5); const r = refine(w, false); expect(r.type).toBe('stroke'); expect((r as { points: number[] }).points).toBe(w); });
  test('نوشتهٔ موج‌دار و کوچک (مثل ۳ فارسی) صاف نمی‌شود', () => { for (const W of [40, 90, 150, 300]) for (const a of [0.04, 0.08, 0.15]) expect(refine(wave(W, a, 1.5), true).type).toBe('stroke'); });
  test('خط راست بلند اصلاح می‌شود و نزدیک افقی به افقی می‌چسبد', () => { expect(refine(line(200), true).type).toBe('line'); const r = refine(line(300, 3), true) as { dy: number }; expect(r.dy).toBe(0); });
  test('خط کوتاه و منحنی دست‌نخورده می‌ماند', () => { expect(refine(line(50), true).type).toBe('stroke'); expect(refine(wave(200, 0.3, 0.5), true).type).toBe('stroke'); });
});

describe('برنامهٔ تبدیل برای شاد', () => {
  const src = { duration: 20, w: 1280, h: 720 };
  test('آرگومان‌های ffmpeg: H.264 + AAC، ۱۶:۹، نرخ فریم ثابت و faststart', () => {
    const a = buildArgs('in.webm', 'out.mp4', planShad(src, { preset: 'small', height: 720, fps: 25, capMB: null, audioKbps: 64 })).join(' ');
    for (const k of ['libx264', 'yuv420p', 'aac', 'scale=1280:720', 'fps=25', '+faststart', '-ac 1']) expect(a).toContain(k);
  });
  test('هرگز بزرگ‌تر از منبع نمی‌شود', () => expect(planShad({ duration: 60, w: 854, h: 480 }, { preset: 'high', height: 1080, fps: 30, capMB: null, audioKbps: 64 }).height).toBe(480));
  test('سقف حجم رعایت می‌شود و سقف خیلی کم هشدار می‌دهد', () => {
    const ok = planShad(src, { preset: 'small', height: 720, fps: 25, capMB: 1, audioKbps: 64 }); expect(ok.maxBytes).toBeLessThan(1024 * 1024); expect(ok.capTooLow).toBe(false);
    expect(planShad(src, { preset: 'small', height: 720, fps: 25, capMB: 0.2, audioKbps: 64 }).capTooLow).toBe(true);
  });
});

describe('ابزارهای آزمایشگاه ریاضی', () => {
  test('همهٔ ابزارها با مقدار پیش‌فرض و همهٔ گزینه‌ها خروجی معتبر می‌دهند', () => {
    let n = 0;
    for (const t of MATH_TOOLS) {
      if (!t.gen) continue;
      const base = Object.fromEntries(t.fields.map((f) => [f.key, f.def]));
      const sel = t.fields.find((f) => f.type === 'select');
      for (const v of [{}, ...(sel?.options ?? []).map((o) => ({ [sel!.key]: o.v }))]) { const g = t.gen({ ...base, ...v }); expect(g.objs.length, t.id).toBeGreaterThan(0); expect(g.w).toBeGreaterThan(0); expect(g.h).toBeGreaterThan(0); n++; }
    }
    expect(n).toBeGreaterThan(40);
  });
  test('ورودی نامعتبر خطای فارسی می‌دهد، نه خرابی', () => {
    const t = (id: string) => MATH_TOOLS.find((x) => x.id === id)!;
    const d = (id: string) => Object.fromEntries(t(id).fields.map((f) => [f.key, f.def]));
    expect(() => t('geo-shape').gen!({ ...d('geo-shape'), kind: 'triangle', a: 1, b: 1, c: 9 })).toThrow(/مثلث/);
    expect(() => t('fraccalc').gen!({ ...d('fraccalc'), op: '/', c: 0 })).toThrow(/صفر/);
  });
});

describe('اعتبارسنجی ورودی (sanitize)', () => {
  test('محتوای خطرناک حذف و مقدارها محدود می‌شوند', () => {
    const d = sanitizeDoc({ name: 'x'.repeat(500), current: 99, pages: [{ id: 'p', name: 'n', bg: 'javascript:1', objects: [
      { id: 'a', type: 'image', src: 'javascript:alert(1)', w: 1, h: 1 }, { id: 'b', type: 'image', src: 'https://evil.example/x.png', w: 1, h: 1 },
      { id: 'c', type: 'image', src: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=', w: 1, h: 1 }, { id: 'd', type: 'image', src: 'data:image/png;base64,iVBORw0KGgo=', w: 1, h: 1 },
      { id: 'e', type: 'script' }, { id: 'f', type: 'text', text: '<img onerror=1>', fontSize: 9999, family: 'Evil', color: 'url(x)', x: NaN },
      { id: 'g', type: 'stroke', points: [1, 'a', 3] }] }] })!;
    expect(d.pages[0].objects.map((o) => o.id)).toEqual(['d', 'f']);
    expect(d.pages[0].bg).toBe('white'); expect(d.name.length).toBe(200); expect(d.current).toBe(0);
    expect(sanitizeDoc({ pages: [] })).toBeNull();
  });
});

test('تبدیل شاد نسبت تصویر عمودی و مربع را حفظ می‌کند', () => {
  const o = { preset: 'small' as const, height: 720 as const, fps: 25 as const, capMB: null, audioKbps: 64 as const };
  expect(planShad({ duration: 10, w: 720, h: 1280 }, o)).toMatchObject({ width: 720, height: 1280 });
  expect(planShad({ duration: 10, w: 1080, h: 1080 }, o)).toMatchObject({ width: 720, height: 720 });
  expect(planShad({ duration: 10, w: 1920, h: 1080 }, o)).toMatchObject({ width: 1280, height: 720 });
});

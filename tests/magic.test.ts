import { describe, expect, test } from 'vitest';
import { buildTemplates, compose, recognize, type Samples, type Stroke } from '../src/features/magic-pen/recognize';
import { localizeDigits, textDir } from '../src/utils/text';

// شکل‌های ساده‌شدهٔ رقم‌ها در کادر ۶۰×۱۰۰ (فقط برای آزمون موتور تشخیص)
const D: Record<string, number[]> = {
  '۱': [30, 0, 36, 100],
  '۲': [0, 5, 8, 30, 28, 36, 50, 22, 60, 0, 34, 30, 30, 100],
  '۳': [0, 4, 6, 28, 18, 30, 24, 10, 30, 30, 44, 32, 58, 0, 30, 30, 26, 100],
  '۴': [55, 4, 20, 0, 6, 18, 40, 34, 4, 40, 32, 30, 34, 100],
  '۵': [30, 0, 4, 50, 0, 80, 14, 96, 30, 66, 46, 96, 60, 80, 56, 50, 30, 0],
  '۶': [55, 6, 30, 0, 14, 16, 30, 30, 56, 28, 30, 60, 8, 100],
  '۷': [0, 0, 30, 100, 60, 0],
  '۸': [0, 100, 30, 0, 60, 100],
  '۹': [50, 30, 24, 40, 6, 24, 18, 4, 42, 0, 50, 24, 54, 100],
};
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) - 0.5;
/** دست‌خط لرزان: نقاط میانی + نویز + اندازه و جای متفاوت */
const write = (p: number[], x = 0, y = 0, k = 1): Stroke => {
  const out: number[] = [];
  for (let i = 0; i + 3 < p.length; i += 2) for (let s = 0; s < 8; s++) out.push(x + k * (p[i] + ((p[i + 2] - p[i]) * s) / 8 + rnd() * 4), y + k * (p[i + 1] + ((p[i + 3] - p[i + 1]) * s) / 8 + rnd() * 4));
  out.push(x + k * p[p.length - 2], y + k * p[p.length - 1]);
  return out;
};
const samples: Samples = Object.fromEntries(Object.entries(D).map(([d, p]) => [d, [1, 2, 3].map(() => [write(p)])]));
const T = buildTemplates(samples);
const read = (s: Stroke[]) => recognize(s, T).map((l) => compose(l.map((g) => g.label)));

describe('قلم جادویی', () => {
  test('رقم‌ها با اندازه‌های متفاوت', () => {
    let good = 0, n = 0;
    for (const [d, p] of Object.entries(D)) for (const k of [0.6, 1, 1.8]) { n++; if (read([write(p, 100, 50, k)])[0] === d) good++; }
    expect(good).toBe(n);
  });
  test('عدد چندرقمی و نقطه به‌عنوان صفر', () => {
    expect(read([write(D['۲'], 0), write(D['۵'], 90), write([0, 0, 3, 3], 190, 50)])).toEqual(['۲۵۰']);
  });
  test('عبارت ریاضی با علامت‌ها', () => {
    const s = [write(D['۷'], 0), write([0, 50, 60, 50], 90), write([30, 20, 30, 80], 90), write(D['۸'], 180), write([0, 40, 60, 40], 270), write([0, 65, 60, 65], 270), write(D['۱'], 360), write(D['۵'], 450)];
    expect(read(s)).toEqual(['۷ + ۸ = ۱۵']);
  });
  test('ضرب، تقسیم، منها', () => {
    expect(read([write(D['۶'], 0), write([0, 20, 60, 80], 90), write([60, 20, 0, 80], 90), write(D['۲'], 180)])).toEqual(['۶ × ۲']);
    expect(read([write(D['۸'], 0), write([28, 25, 31, 28], 90), write([0, 50, 60, 50], 90), write([28, 72, 31, 75], 90), write(D['۲'], 180), write([0, 50, 50, 50], 270), write(D['۱'], 360)])).toEqual(['۸ ÷ ۲ − ۱']);
  });
  test('دو سطر جدا', () => { expect(read([write(D['۳'], 0, 0), write(D['۴'], 0, 220)])).toEqual(['۳', '۴']); });
  test('عبارت تبدیل‌شده چپ‌به‌راست و با رقم فارسی می‌ماند', () => {
    expect(textDir('\u202D۱۲ + ۵\u202C')).toBe('ltr');
    expect(localizeDigits('\u202D۱۲ + 5\u202C')).toBe('\u202D۱۲ + ۵\u202C');
  });
});

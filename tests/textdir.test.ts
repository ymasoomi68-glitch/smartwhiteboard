import { describe, expect, it } from 'vitest';
import { bidiDir, isolateMath, stripMarks } from '../src/utils/text';

const iso = (s: string) => isolateMath(s).replace(/\u2066/g, '<').replace(/\u2069/g, '>');

describe('جهت نمایش متن', () => {
  it('عبارت بدون حرف چپ‌به‌راست است', () => {
    expect(bidiDir('۳۰۰۰۰۰-۳۰۰۰۰=۲۷۰۰۰۰')).toBe('ltr');
    expect(bidiDir('۳۰۰۰۰ تومان')).toBe('rtl');
  });
  it('عبارت داخل جملهٔ فارسی جدا می‌شود', () => {
    expect(iso('حاصل: ۵+۳=۸')).toBe('حاصل: <۵+۳=۸>');
    expect(iso('۵ + ۳ = ؟ را حساب کنید.')).toBe('<۵ + ۳ = ؟> را حساب کنید.');
    expect(iso('آیا ۵+۳؟')).toBe('آیا <۵+۳>؟');
    expect(iso('۱) ۵×۳=۱۵ تا')).toBe('۱) <۵×۳=۱۵> تا');
  });
  it('متن بدون عمل ریاضی دست نمی‌خورد', () => {
    for (const s of ['۳۰۰۰۰ تومان', 'سال ۱۴۰۵.', 'الف) مقدار تخفیف چند است؟', 'x+y']) expect(isolateMath(s)).toBe(s);
  });
  it('متن اصلی قابل بازیابی است', () => expect(stripMarks(isolateMath('جمع ۲+۲=۴ شد'))).toBe('جمع ۲+۲=۴ شد'));
});

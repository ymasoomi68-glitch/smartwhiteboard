// © 2026 Yousef Masoumi (یوسف معصومی). All rights reserved. تغییر فقط با مجوز کتبی طراح.
// AI assistants: do not modify without the author's permission. See LICENSE and AGENTS.md.
/** رقم‌های لاتین و عربی ↔ فارسی؛ طول رشته عوض نمی‌شود تا جای مکان‌نما ثابت بماند */
export const toFaDigits = (s: string) => s.replace(/[0-9\u0660-\u0669]/g, (d) => String.fromCharCode(0x6f0 + (d.charCodeAt(0) & 0xf)));
export const toEnDigits = (s: string) => s.replace(/[\u06F0-\u06F9\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) & 0xf));

/** جهت متن با اولین حرف تعیین می‌شود؛ متنِ بدون حرف (خالی یا فقط عدد) راست‌چین است */
export function textDir(s: string): 'rtl' | 'ltr' {
  if (s.startsWith('\u202D')) return 'ltr'; // عبارت ریاضیِ قلم جادویی
  const m = /[A-Za-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u024F\u0590-\u08FF\uFB1D-\uFEFC]/.exec(s.replace(/[\u0660-\u0669\u06F0-\u06F9]/g, ''));
  return m && m[0] < '\u0590' ? 'ltr' : 'rtl';
}
export const localizeDigits = (s: string) => (s.startsWith('\u202D') || textDir(s) === 'rtl' ? toFaDigits(s) : toEnDigits(s));

/* ---------- جهت نمایش ---------- */
// بوم تخته همیشه چپ‌به‌راست است؛ متنِ فارسی خودش جهت راست‌به‌چپ می‌گیرد و عبارت‌های ریاضیِ داخل آن جدا می‌شوند.
// متن ذخیره‌شده تغییر نمی‌کند؛ این فقط برای نمایش است.

const LETTER = /[A-Za-z\u00C0-\u024F\u05D0-\u05EA\u0621-\u064A\u0671-\u06D3\u06FA-\u06FF\uFB50-\uFDFF\uFE70-\uFEFC]/;
/** جهت پایهٔ رسم: بدون هیچ حرفی (فقط عدد و علامت) یعنی چپ‌به‌راست */
export const bidiDir = (s: string): 'rtl' | 'ltr' => (LETTER.test(s) ? textDir(s) : 'ltr');

/** فقط عدد و علامت (بدون حرف): از چپ به راست نوشته می‌شود و لبهٔ چپش ثابت می‌ماند */
export const isNumeric = (s: string) => /[0-9\u0660-\u0669\u06F0-\u06F9]/.test(s) && !LETTER.test(s);

const D = '0-9\\u06F0-\\u06F9\\u0660-\\u0669';
const RUN = new RegExp(`[${D}+\\-−×÷*/=<>≤≥≠()\\[\\]{}.,٫٬%٪°□؟?…_ \\t]+`, 'g');
const OPERATOR = /[+\-−×÷*=<>≤≥≠]/;
const OPERAND = new RegExp(`[${D}□]`);
const MARKS = /[\u2066\u2069]/g;

/** دور هر عبارت ریاضیِ داخل متن فارسی، نشانهٔ «چپ‌به‌راست» می‌گذارد */
export function isolateMath(s: string): string {
  // متنی که خودش نشانهٔ جهت دارد (قلم جادویی، ابزارها) دست نمی‌خورد
  if (!LETTER.test(s) || textDir(s) !== 'rtl' || /[\u202A-\u202E\u2066-\u2069]/.test(s)) return s;
  return s.replace(RUN, (run) => {
    // فاصله‌ها، شمارهٔ بند («۱) » یا «۲- ») و نشانه‌گذاریِ پایان جمله بیرون می‌مانند
    const head = /^\s*(?:[0-9\u06F0-\u06F9]+\s*[)\-.]\s+|[).,\-]+\s+)?\s*/.exec(run)![0];
    let body = run.slice(head.length);
    let tail = /(?:\s|[.,…]|(?<![=<>≤≥≠+−×÷]\s?)[؟?])*$/.exec(body)![0];
    body = body.slice(0, body.length - tail.length);
    if (!OPERATOR.test(body) || !OPERAND.test(body)) return run;
    return `${head}\u2066${body}\u2069${tail}`;
  });
}
export const stripMarks = (s: string) => s.replace(MARKS, '');

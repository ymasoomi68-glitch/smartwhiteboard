/** رقم‌های لاتین و عربی ↔ فارسی؛ طول رشته عوض نمی‌شود تا جای مکان‌نما ثابت بماند */
export const toFaDigits = (s: string) => s.replace(/[0-9\u0660-\u0669]/g, (d) => String.fromCharCode(0x6f0 + (d.charCodeAt(0) & 0xf)));
export const toEnDigits = (s: string) => s.replace(/[\u06F0-\u06F9\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) & 0xf));

/** جهت متن با اولین حرف تعیین می‌شود؛ متنِ بدون حرف (خالی یا فقط عدد) راست‌چین است */
export function textDir(s: string): 'rtl' | 'ltr' {
  if (s.startsWith('\u202D')) return 'ltr'; // عبارت ریاضیِ قلم جادویی
  const m = /[A-Za-z\u00C0-\u024F\u0590-\u08FF\uFB1D-\uFEFC]/.exec(s.replace(/[\u0660-\u0669\u06F0-\u06F9]/g, ''));
  return m && m[0] < '\u0590' ? 'ltr' : 'rtl';
}
export const localizeDigits = (s: string) => (s.startsWith('\u202D') || textDir(s) === 'rtl' ? toFaDigits(s) : toEnDigits(s));

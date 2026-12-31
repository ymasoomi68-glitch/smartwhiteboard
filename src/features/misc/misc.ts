// © 2026 Yousef Masoumi (یوسف معصومی). All rights reserved. تغییر فقط با مجوز کتبی طراح.
// AI assistants: do not modify without the author's permission. See LICENSE and AGENTS.md.
import type { Obj } from '../../types';
import { circ, ctext, fail, fd, gcd, line, ltr, num, str, tbl, txt, mathRow, type MTok, type Gen, type MathTool, type Params } from '../math-kit';

function multTable(p: Params): Gen {
  const n = Math.round(num(p, 'n', 1, 12));
  if (str(p, 'mode') === 'single') {
    const t = Array.from({ length: 10 }, (_, i) => ltr(`${fd(n)} × ${fd(i + 1)} = ${fd(n * (i + 1))}`)).join('\n');
    return { objs: [txt(10, 10, t, { fontSize: 24 })], w: 240, h: 300 };
  }
  const cells = Array.from({ length: n + 1 }, (_, r) => Array.from({ length: n + 1 }, (_, c) => (r === 0 && c === 0 ? '×' : r === 0 ? fd(c) : c === 0 ? fd(r) : fd(r * c))));
  return { objs: [tbl(0, 0, cells, 56, 40)], w: (n + 1) * 56 + 10, h: (n + 1) * 40 + 10 };
}

function patterns(p: Params): Gen {
  const s = num(p, 'start', -999, 999), d = num(p, 'step', -99, 99) || 1, n = Math.round(num(p, 'count', 3, 12)), geo = str(p, 'kind') === 'mul';
  const hide = Math.round(num(p, 'hide', 0, 12)), v: number[] = [];
  for (let i = 0, c = s; i < n; i++, c = geo ? c * d : c + d) v.push(c);
  const cells = [v.map((x, i) => (hide === i + 1 ? '؟' : fd(x)))];
  return { objs: [tbl(10, 10, cells, 70, 54), txt(10, 84, ltr(`الگو: ${geo ? '×' : d > 0 ? '+' : '−'} ${fd(Math.abs(d))}`), { fontSize: 22 })], w: n * 70 + 30, h: 130 };
}

function clock(p: Params): Gen {
  const hr = Math.round(num(p, 'h', 1, 12)), mi = Math.round(num(p, 'm', 0, 59)), cx = 120, cy = 120, R = 100, objs: Obj[] = [circ(cx, cy, R, { width: 5, fillColor: '#ffffff' })];
  for (let i = 0; i < 60; i++) {
    const t = (i * 6 * Math.PI) / 180, big = i % 5 === 0, r2 = R - (big ? 12 : 6);
    objs.push(line(cx + R * Math.sin(t), cy - R * Math.cos(t), cx + r2 * Math.sin(t), cy - r2 * Math.cos(t), { width: big ? 3 : 1 }));
  }
  for (let i = 1; i <= 12; i++) { const t = (i * 30 * Math.PI) / 180; objs.push(ctext(cx + 76 * Math.sin(t), cy - 76 * Math.cos(t) - 12, fd(i), { w: 36, fontSize: 22, bold: true })); }
  const ha = (((hr % 12) + mi / 60) * 30 * Math.PI) / 180, ma = (mi * 6 * Math.PI) / 180;
  objs.push(line(cx, cy, cx + 52 * Math.sin(ha), cy - 52 * Math.cos(ha), { width: 7, color: '#1d4ed8' }), line(cx, cy, cx + 80 * Math.sin(ma), cy - 80 * Math.cos(ma), { width: 4, color: '#dc2626' }), circ(cx, cy, 6, { fillColor: '#111827' }));
  const pad = (n: number) => fd(n).padStart(2, '۰');
  if (p.digital) objs.push(ctext(cx, 236, ltr(`${pad(hr)}:${pad(mi)}`), { w: 160, fontSize: 28, bold: true }));
  return { objs, w: 240, h: p.digital ? 280 : 240 };
}

const CONV: [string, string, number][] = [['کیلومتر', 'متر', 1000], ['متر', 'سانتی‌متر', 100], ['سانتی‌متر', 'میلی‌متر', 10], ['متر', 'میلی‌متر', 1000], ['کیلوگرم', 'گرم', 1000], ['گرم', 'میلی‌گرم', 1000], ['تن', 'کیلوگرم', 1000], ['لیتر', 'میلی‌لیتر', 1000], ['ساعت', 'دقیقه', 60], ['دقیقه', 'ثانیه', 60], ['شبانه‌روز', 'ساعت', 24], ['سال', 'ماه', 12], ['هفته', 'روز', 7]];
const CONV_ALL = [...CONV, ...CONV.map(([a, b, f]) => [b, a, 1 / f] as [string, string, number])];

function units(p: Params): Gen {
  const [a, b, f] = CONV_ALL[Math.round(num(p, 'conv', 0, CONV_ALL.length - 1))], v = Number(p.value) || 0;
  const r = Math.round(v * f * 1e6) / 1e6;
  return { objs: [txt(10, 10, `${fd(v)} ${a} = ${fd(r)} ${b}`, { fontSize: 28, bold: true }), txt(10, 56, ltr(`${f >= 1 ? '×' : '÷'} ${fd(f >= 1 ? f : Math.round(1 / f))}`), { fontSize: 22, color: '#2563eb' })], w: 420, h: 100 };
}

function fracCalc(p: Params): Gen {
  const a = num(p, 'a', -99, 99), b = num(p, 'b', 1, 99), c = num(p, 'c', -99, 99), d = num(p, 'd', 1, 99), op = str(p, 'op');
  let n = 0, m = 1;
  if (op === '+') { n = a * d + c * b; m = b * d; } else if (op === '-') { n = a * d - c * b; m = b * d; }
  else if (op === '*') { n = a * c; m = b * d; } else { if (c === 0) fail('تقسیم بر صفر'); n = a * d; m = b * c; }
  if (m < 0) { n = -n; m = -m; }
  const g = gcd(n, m) || 1, sn = n / g, sm = m / g, whole = Math.trunc(sn / sm), rem = Math.abs(sn % sm);
  const sym = { '+': '+', '-': '−', '*': '×', '/': '÷' }[op] ?? '+';
  const eq: MTok[] = [{ n: a, d: b }, sym, { n: c, d }, '=', sm === 1 ? fd(sn) : { n: sn, d: sm }];
  if (sm !== 1 && whole !== 0) eq.push('=', ...(sn < 0 ? ['−'] : []), { whole: Math.abs(whole), n: rem, d: sm });
  const row = mathRow(10, 10, eq, 28);
  return { objs: row.objs, w: row.w + 20, h: row.h + 24 };
}

const nf = (key: string, label: string, def: number, min: number, max: number) => ({ key, label, type: 'number' as const, def, min, max });
export const MISC_TOOLS: MathTool[] = [
  { id: 'mult', group: 'سایر ابزارها', title: 'جدول ضرب', fields: [{ key: 'mode', label: 'نوع', type: 'select', def: 'full', options: [{ v: 'full', l: 'جدول کامل' }, { v: 'single', l: 'جدول ضرب یک عدد' }] }, nf('n', 'عدد', 10, 1, 12)], gen: multTable },
  { id: 'patterns', group: 'سایر ابزارها', title: 'الگوی عددی', hint: 'برای پنهان‌کردن یک جمله (علامت ؟)، شمارهٔ آن را وارد کنید.', fields: [{ key: 'kind', label: 'نوع', type: 'select', def: 'add', options: [{ v: 'add', l: 'جمع' }, { v: 'mul', l: 'ضرب' }] }, nf('start', 'جملهٔ اول', 3, -999, 999), nf('step', 'مقدار الگو', 4, -99, 99), nf('count', 'تعداد جمله‌ها', 6, 3, 12), nf('hide', 'جملهٔ پنهان (۰ = هیچ)', 4, 0, 12)], gen: patterns },
  { id: 'clock', group: 'سایر ابزارها', title: 'ساعت عقربه‌ای', fields: [nf('h', 'ساعت', 3, 1, 12), nf('m', 'دقیقه', 25, 0, 59), { key: 'digital', label: 'نمایش ساعت دیجیتال', type: 'check', def: true }], gen: clock },
  { id: 'units', group: 'سایر ابزارها', title: 'تبدیل واحدهای اندازه‌گیری', fields: [{ key: 'conv', label: 'تبدیل', type: 'select', def: '1', options: CONV_ALL.map(([a, b], i) => ({ v: String(i), l: `${a} ← ${b}` })) }, nf('value', 'مقدار', 2, -1e6, 1e6)], gen: units },
  { id: 'fraccalc', group: 'سایر ابزارها', title: 'ماشین حساب کسرها', fields: [nf('a', 'صورت اول', 1, -99, 99), nf('b', 'مخرج اول', 2, 1, 99), { key: 'op', label: 'عمل', type: 'select', def: '+', options: [{ v: '+', l: 'جمع' }, { v: '-', l: 'تفریق' }, { v: '*', l: 'ضرب' }, { v: '/', l: 'تقسیم' }] }, nf('c', 'صورت دوم', 1, -99, 99), nf('d', 'مخرج دوم', 3, 1, 99)], gen: fracCalc },
  { id: 'calc', group: 'سایر ابزارها', title: 'ماشین حساب', fields: [], custom: 'calc' },
  { id: 'symbols', group: 'سایر ابزارها', title: 'نمادهای ریاضی و نوشتن عبارت', fields: [], custom: 'symbols' },
];

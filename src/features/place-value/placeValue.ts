// © 2026 Yousef Masoumi (یوسف معصومی). All rights reserved. تغییر فقط با مجوز کتبی طراح.
// AI assistants: do not modify without the author's permission. See LICENSE and AGENTS.md.
import type { Obj } from '../../types';
import { circ, ctext, fail, fd, line, ltr, num, rect, shp, str, tbl, txt, type MathTool, type Params, type Gen } from '../math-kit';

const INT_NAMES = ['یکان', 'دهگان', 'صدگان', 'هزارگان', 'ده‌هزارگان', 'صدهزارگان', 'میلیون‌ها'];
const DEC_NAMES = ['دهم', 'صدم', 'هزارم'];
const digit = (c: string) => fd(Number(c));

function table(p: Params): Gen {
  const raw = str(p, 'num').replace(/[^0-9.]/g, '');
  if (!raw) fail('یک عدد وارد کنید');
  const [ipRaw, dpRaw = ''] = raw.split('.');
  const ip = ipRaw.replace(/^0+(?=\d)/, '') || '0', dp = dpRaw.slice(0, 3);
  if (ip.length > 7) fail('حداکثر ۷ رقم صحیح');
  const head: string[] = [], row: string[] = [];
  for (let i = ip.length - 1; i >= 0; i--) { head.push(INT_NAMES[i]); row.push(digit(ip[ip.length - 1 - i])); }
  if (dp) { head.push(''); row.push('٫'); [...dp].forEach((c, i) => { head.push(DEC_NAMES[i]); row.push(digit(c)); }); }
  const terms: string[] = [];
  [...ip].forEach((c, i) => { if (c !== '0') terms.push(fd(Number(c) * 10 ** (ip.length - 1 - i))); });
  [...dp].forEach((c, i) => { if (c !== '0') terms.push(fd(Number((Number(c) * 10 ** -(i + 1)).toFixed(i + 1)))); });
  const cw = 100, ch = 46;
  return { objs: [tbl(0, 0, [head, row], cw, ch), txt(0, ch * 2 + 22, ltr(`${fd(Number(raw))} = ${terms.join(' + ') || '۰'}`), { fontSize: 24 })], w: head.length * cw + 10, h: ch * 2 + 70 };
}

function blocks(p: Params): Gen {
  const n = Math.round(num(p, 'n', 0, 999)), h = Math.floor(n / 100), t = Math.floor((n % 100) / 10), o = n % 10, objs: Obj[] = [];
  const S = 70, rowsY = [10, S + 60, S + 60 + 100 + 30];
  const lab = (y: number, text: string, count: number) => objs.push(txt(10, y, `${text}: ${fd(count)}`, { fontSize: 20, bold: true }));
  lab(rowsY[0], 'صدگان', h); for (let i = 0; i < h; i++) objs.push(shp('grid', 10 + i * (S + 12), rowsY[0] + 30, S, S, { cols: 10, rows: 10, fillColor: '#bfdbfe', width: 2, color: '#1d4ed8' }));
  lab(rowsY[1] + 4, 'دهگان', t); for (let i = 0; i < t; i++) objs.push(shp('grid', 10 + i * 22, rowsY[1] + 34, 14, 70, { cols: 1, rows: 10, fillColor: '#bbf7d0', width: 2, color: '#15803d' }));
  lab(rowsY[2], 'یکان', o); for (let i = 0; i < o; i++) objs.push(rect(10 + i * 22, rowsY[2] + 30, 14, 14, { fillColor: '#fde68a', color: '#b45309' }));
  objs.push(ctext(Math.max(200, h * (S + 12)) / 2, rowsY[2] + 62, ltr(`${fd(n)} = ${fd(h * 100)} + ${fd(t * 10)} + ${fd(o)}`), { w: 360, fontSize: 22 }));
  return { objs, w: Math.max(260, 20 + h * (S + 12)), h: rowsY[2] + 100 };
}

function abacus(p: Params): Gen {
  const s = String(Math.round(num(p, 'n', 0, 99999))), objs: Obj[] = [], cw = 80, H = 230, top = 36;
  objs.push(rect(10, top - 14, s.length * cw + 20, H + 14, { width: 4, color: '#92400e', fillColor: '#fffbeb' }));
  [...s].forEach((c, i) => {
    const cx = 20 + i * cw + cw / 2, pos = s.length - 1 - i;
    objs.push(line(cx, top, cx, top + H - 30, { width: 3, color: '#92400e' }), ctext(cx, 4, digit(c), { w: 60, fontSize: 24, bold: true }));
    for (let k = 0; k < Number(c); k++) objs.push(circ(cx, top + H - 46 - k * 21, 10, { fillColor: ['#dc2626', '#2563eb', '#16a34a'][pos % 3], color: '#111827', width: 1.5 }));
    objs.push(ctext(cx, top + H - 22, INT_NAMES[pos], { w: cw, fontSize: 14 }));
  });
  return { objs, w: s.length * cw + 40, h: top + H + 20 };
}

export const PLACEVALUE_TOOLS: MathTool[] = [
  { id: 'place-table', group: 'ارزش مکانی', title: 'جدول ارزش مکانی', hint: 'اعداد صحیح یا اعشاری تا سه رقم اعشار', fields: [{ key: 'num', label: 'عدد', type: 'text', def: '345.27' }], gen: table },
  { id: 'blocks', group: 'ارزش مکانی', title: 'بلوک‌های ده‌دهی', fields: [{ key: 'n', label: 'عدد (۰ تا ۹۹۹)', type: 'number', def: 236, min: 0, max: 999 }], gen: blocks },
  { id: 'abacus', group: 'ارزش مکانی', title: 'چرتکهٔ آموزشی', fields: [{ key: 'n', label: 'عدد (تا ۹۹۹۹۹)', type: 'number', def: 1306, min: 0, max: 99999 }], gen: abacus },
];

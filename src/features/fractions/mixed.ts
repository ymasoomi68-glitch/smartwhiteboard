// © 2026 Yousef Masoumi (یوسف معصومی). All rights reserved. تغییر فقط با مجوز کتبی طراح.
// AI assistants: do not modify without the author's permission. See LICENSE and AGENTS.md.
import type { Obj } from '../../types';
import { fail, fd, mathRowAt, type MTok, num, PAL, str, type Field, type Gen, type MathTool, type Params } from '../math-kit';
import { fracPic } from './fractions';

const nf = (key: string, label: string, def: number, min: number, max: number): Field => ({ key, label, type: 'number', def, min, max });

function mixed(p: Params): Gen {
  const imp = str(p, 'mode') === 'improper', d = num(p, 'den', 2, 12);
  let whole: number, n: number, total: number;
  if (imp) { total = num(p, 'top', 1, 60); if (Math.ceil(total / d) > 8) fail('عدد خیلی بزرگ است'); whole = Math.floor(total / d); n = total % d; }
  else { whole = num(p, 'whole', 0, 8); n = Math.min(num(p, 'num', 0, 11), d - 1); total = whole * d + n; }
  const st = str(p, 'style') === 'bar' ? 'bar' : 'circle', size = 100, gap = 20;
  const count = whole + (n > 0 ? 1 : 0) || 1, perRow = st === 'bar' ? 2 : 4;
  const cw = st === 'bar' ? size * 2 : size, ch = st === 'bar' ? size * 0.3 : size;
  const objs: Obj[] = [];
  for (let i = 0; i < count; i++) {
    const x = 20 + (i % perRow) * (cw + gap), y = 10 + Math.floor(i / perRow) * (ch + gap);
    objs.push(...fracPic(st, i < whole ? d : n, d, x, y, size, PAL[i < whole ? 0 : 1]));
  }
  const rows = Math.ceil(count / perRow), H = 10 + rows * (ch + gap);
  const left: MTok = n > 0 ? { whole, n, d } : fd(whole);
  const mid = 20 + (Math.min(count, perRow) * (cw + gap)) / 2;
  const row = mathRowAt(mid, H + 6, [left, '=', { n: total, d }], 26);
  objs.push(...row.objs);
  return { objs, w: Math.max(40 + Math.min(count, perRow) * (cw + gap), mid + row.w / 2 + 10), h: H + row.h + 16 };
}

export const MIXED_TOOLS: MathTool[] = [{
  id: 'mixed', group: 'عدد مخلوط', title: 'عدد مخلوط و کسر غیرحقیقی', hint: 'حالت «عدد مخلوط» را به کسر و حالت «کسر» را به عدد مخلوط تبدیل می‌کند.',
  fields: [
    { key: 'mode', label: 'ورودی', type: 'select', def: 'mixed', options: [{ v: 'mixed', l: 'عدد مخلوط' }, { v: 'improper', l: 'کسر (صورت > مخرج)' }] },
    { key: 'style', label: 'نمایش', type: 'select', def: 'circle', options: [{ v: 'circle', l: 'دایره‌ای' }, { v: 'bar', l: 'نواری' }] },
    nf('whole', 'عدد صحیح', 2, 0, 8), nf('num', 'صورت کسر', 1, 0, 11), nf('top', 'صورت (حالت کسر)', 9, 1, 60), nf('den', 'مخرج', 4, 2, 12)],
  gen: mixed,
}];

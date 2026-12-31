// © 2026 Yousef Masoumi (یوسف معصومی). All rights reserved. تغییر فقط با مجوز کتبی طراح.
// AI assistants: do not modify without the author's permission. See LICENSE and AGENTS.md.
import { fail, fd, num, str, tbl, type Field, type Gen, type MathTool, type Params } from '../math-kit';
import { add, angleMark, area, arcPts, arrows, C, center, clipHalf, corner, dash, dist, dot, foot, grid, half, inAngle, isInvariant, label, LETTERS, lesson, math, mid, moving, mul, path, polar, reflect, ring, sector, seg, sub, ticks, unit, type P } from './kit';

const GROUP = 'تقارن و چندضلعی‌ها (فصل ۴)';
const sel = (key: string, label_: string, def: string, options: [string, string][], showIf?: Field['showIf']): Field => ({ key, label: label_, type: 'select', def, options: options.map(([v, l]) => ({ v, l })), showIf });
const nf = (key: string, label_: string, def: number, min: number, max: number, showIf?: Field['showIf']): Field => ({ key, label: label_, type: 'number', def, min, max, showIf });
const when = (key: string, ...vals: string[]) => (p: Params) => vals.includes(String(p[key]));

/* ───────── ۱) قرینه‌یابی روی صفحهٔ شطرنجی ───────── */
const PRESETS: Record<string, [P[], P[]]> = { // [برای محور عمودی/افقی، برای محور مورب]
  point: [[[2, 2]], [[1, 4]]],
  segment: [[[4, 1], [2, 3]], [[1, 3], [3, 6]]],
  triangle: [[[2, 0], [0, 3], [4, 4]], [[0, 1], [0, 5], [4, 6]]],
  lshape: [[[1, 0], [2, 0], [2, 1], [4, 1], [5, 3], [1, 3]], [[0, 2], [1, 2], [1, 4], [2, 4], [3, 6], [0, 6]]],
  arrow: [[[1, 2], [3, 2], [3, 1], [5, 3], [3, 5], [3, 4], [1, 4]], [[0, 3], [2, 5], [2, 4], [4, 6], [0, 6]]],
};
export const parsePoints = (s: string): P[] => s.split(';').map((t) => t.split(',').map(Number) as P).filter((p) => p.length === 2 && p.every((v) => Number.isInteger(v) && v >= 0 && v <= 6)).slice(0, 8);

function findImage(p: Params): Gen {
  const axis = str(p, 'axis'), ruler = str(p, 'method') === 'ruler', U = 34, diag = axis === 'd';
  const src = str(p, 'shape') === 'custom' ? parsePoints(str(p, 'pts')) : (PRESETS[str(p, 'shape')] ?? PRESETS.triangle)[diag ? 1 : 0];
  if (!src.length) fail('روی صفحهٔ کوچک، رأس‌های شکل را به ترتیب انتخاب کنید');
  const [cols, rows] = axis === 'v' ? [14, 8] : axis === 'h' ? [8, 14] : [8, 8];
  const a: P = axis === 'v' ? [7, 0] : axis === 'h' ? [0, 7] : [0, 0], b: P = axis === 'v' ? [7, 8] : axis === 'h' ? [8, 7] : [8, 8];
  const S = src.map((q) => mul(axis === 'v' ? add(q, [0, 1]) : axis === 'h' ? add(q, [1, 0]) : q, U));
  const A = mul(a, U), B = mul(b, U), I = S.map((q) => reflect(q, A, B)), F = S.map((q) => foot(q, A, B));
  const L = lesson(), many = S.length > 2;
  L.add(0, grid(cols, rows, U), seg(A, B, { color: C.axis, width: 3 }));
  if (many) L.add(0, area(S)); else if (S.length === 2) L.add(0, seg(S[0], S[1], { color: C.shape, width: 3 }));
  const out = (q: P, c: P): P => add(q, mul(unit(sub(q, c)), 17));
  const cs = center(S), ci = center(I);
  S.forEach((q, i) => L.add(0, dot(q), label(S.length > 1 ? out(q, cs) : add(q, [0, -18]), LETTERS[i], { color: C.shape })));
  const off = (q: P) => dist(q, foot(q, A, B)) < 1; // نقطهٔ روی محور
  const distance = (q: P) => (diag ? '' : fd(Math.round((dist(q, foot(q, A, B)) / U) * 2) / 2));
  const up: P = axis === 'h' ? [14, 0] : [0, -10];
  let step = 1;
  S.forEach((q, i) => {
    if (off(q)) return;
    L.add(step, dash(q, F[i]));
    if (ruler) L.add(step, angleMark(F[i], q, B, 18));
    L.add(ruler ? step + 1 : step, ...(distance(q) ? [label(add(mid(q, F[i]), up), distance(q), { color: C.help, fontSize: 17 })] : ticks(q, F[i], 1)));
  });
  step = ruler ? 3 : 2;
  S.forEach((q, i) => {
    if (!off(q)) L.add(step, dash(F[i], I[i]), ...(distance(q) ? [label(add(mid(F[i], I[i]), up), distance(q), { color: C.help, fontSize: 17 })] : ticks(F[i], I[i], 1)));
    L.add(step, dot(I[i], C.image), label(S.length > 1 ? out(I[i], ci) : add(I[i], [0, -18]), `${LETTERS[i]}′`, { color: C.image }));
  });
  step++;
  if (many) L.add(step, moving(I, { k: 'fold', a: [...A, ...B] }));
  else if (S.length === 2) L.add(step, { ...path(I, { color: C.image, width: 3 }), anim: { k: 'fold', a: [...A, ...B] } });
  return L.done(cols * U, rows * U);
}

/* ───────── شکل‌های آماده (مرکز = صفر) ───────── */
const R = 95;
const rectP = (w: number, h: number, x = 0, y = 0): P[] => [[x - w / 2, y - h / 2], [x + w / 2, y - h / 2], [x + w / 2, y + h / 2], [x - w / 2, y + h / 2]];
const plus: P[] = [[-30, -90], [30, -90], [30, -30], [90, -30], [90, 30], [30, 30], [30, 90], [-30, 90], [-30, 30], [-90, 30], [-90, -30], [-30, -30]];
const turnBy = (pts: P[], deg: number): P[] => pts.map(([x, y]) => { const t = (deg * Math.PI) / 180; return [Math.round((x * Math.cos(t) - y * Math.sin(t)) * 1000) / 1000, Math.round((x * Math.sin(t) + y * Math.cos(t)) * 1000) / 1000]; });
interface Sh { name: string; parts: P[][]; axes: number[] | 'all' } // زاویهٔ خط‌های تقارن (درجه، ۰ = افقی)
const star: P[] = Array.from({ length: 16 }, (_, i) => polar([0, 0], i % 2 ? 62 : 100, 90 + i * 22.5));
export const SHAPES: Record<string, Sh> = {
  equilateral: { name: 'مثلث متساوی‌الاضلاع', parts: [ring([0, 0], R, 3)], axes: [90, 30, 150] },
  isosceles: { name: 'مثلث متساوی‌الساقین', parts: [[[0, -90], [65, 70], [-65, 70]]], axes: [90] },
  scalene: { name: 'مثلث مختلف‌الاضلاع', parts: [[[-30, -80], [100, 60], [-90, 60]]], axes: [] },
  square: { name: 'مربع', parts: [rectP(150, 150)], axes: [90, 0, 45, 135] },
  rect: { name: 'مستطیل', parts: [rectP(200, 110)], axes: [90, 0] },
  rhombus: { name: 'لوزی', parts: [[[0, -100], [65, 0], [0, 100], [-65, 0]]], axes: [90, 0] },
  parallelogram: { name: 'متوازی‌الاضلاع', parts: [[[-70, -55], [110, -55], [70, 55], [-110, 55]]], axes: [] },
  trapezoid: { name: 'ذوزنقهٔ متساوی‌الساقین', parts: [[[-50, -55], [50, -55], [100, 55], [-100, 55]]], axes: [90] },
  righttrap: { name: 'ذوزنقهٔ قائم‌الزاویه', parts: [[[-90, -55], [30, -55], [100, 55], [-90, 55]]], axes: [] },
  pentagon: { name: 'پنج‌ضلعی منتظم', parts: [ring([0, 0], R, 5)], axes: [90, 126, 162, 18, 54] },
  hexagon: { name: 'شش‌ضلعی منتظم', parts: [ring([0, 0], R, 6, 0)], axes: [0, 30, 60, 90, 120, 150] },
  octagon: { name: 'هشت‌ضلعی منتظم', parts: [ring([0, 0], R, 8, 22.5)], axes: [0, 22.5, 45, 67.5, 90, 112.5, 135, 157.5] },
  circle: { name: 'دایره', parts: [ring([0, 0], R, 48)], axes: 'all' },
  semicircle: { name: 'نیم‌دایره', parts: [arcPts([0, 45], 100, 0, 180, 36)], axes: [90] },
  arrow: { name: 'فلش', parts: [[[0, -100], [60, -35], [25, -35], [25, 90], [-25, 90], [-25, -35], [-60, -35]]], axes: [90] },
  plus: { name: 'علامت جمع (+)', parts: [plus], axes: [90, 0, 45, 135] },
  times: { name: 'علامت ضرب (×)', parts: [turnBy(plus, 45)], axes: [90, 0, 45, 135] },
  divide: { name: 'علامت تقسیم (÷)', parts: [rectP(180, 30), ring([0, -55], 20, 24), ring([0, 55], 20, 24)], axes: [90, 0] },
  star: { name: 'ستارهٔ هشت‌پر', parts: [star], axes: [0, 22.5, 45, 67.5, 90, 112.5, 135, 157.5] },
};
const shapeOpts = Object.entries(SHAPES).map(([k, s]) => [k, s.name] as [string, string]);
const M: P = [140, 140];
const place = (parts: P[][], c: P = M) => parts.map((pp) => pp.map((q) => add(q, c)));
const axisEnds = (deg: number, c: P = M, r = 128): [P, P] => [polar(c, r, deg), polar(c, r, deg + 180)];

/* ───────── ۲) تقارن محوری ───────── */
function axial(p: Params): Gen {
  const sh = SHAPES[str(p, 'shape')] ?? SHAPES.square, mode = str(p, 'mode'), parts = place(sh.parts), L = lesson();
  const all = sh.axes === 'all', axes = sh.axes === 'all' ? [90, 0, 45, 135] : sh.axes;
  if (mode === 'lines') {
    parts.forEach((pp) => L.add(0, area(pp)));
    L.add(0, label([140, 290], 'خط‌های تقارن این شکل را رسم کنید.', { w: 340 }));
    axes.forEach((d, i) => L.add(i + 1, dash(...axisEnds(d), { color: C.axis, width: 2.5 })));
    L.add(axes.length + 1, label([140, 322], all ? 'دایره بی‌شمار خط تقارن دارد.' : axes.length ? `تعداد خط‌های تقارن: ${fd(axes.length)}` : 'این شکل خط تقارن ندارد.', { w: 340, color: C.ok, bold: true }));
    return L.done(280, 345);
  }
  if (mode === 'half') {
    const d = axes[0];
    if (d === undefined) fail('این شکل خط تقارن ندارد؛ شکل دیگری انتخاب کنید');
    const [A, B] = axisEnds(d!), halves = parts.map((pp) => clipHalf(pp, A, B, 1)).filter((h) => h.length > 2);
    halves.forEach((h) => L.add(0, area(h)));
    L.add(0, seg(A, B, { color: C.axis, width: 3 }), label([140, 290], 'نیمهٔ دیگر شکل را بکشید.', { w: 340 }));
    halves.forEach((h) => L.add(1, moving(h.map((q) => reflect(q, A, B)), { k: 'fold', a: [...A, ...B] })));
    return L.done(280, 310);
  }
  // آیا این خط، خط تقارن است؟ نیمهٔ شکل روی خط تا می‌شود
  const which = str(p, 'line');
  let ends = axisEnds(which === 'h' ? 0 : which === 'd1' ? 45 : which === 'd2' ? 135 : 90);
  if (which === 'diag') {
    if (parts[0].length !== 4) fail('«قطر شکل» فقط برای چهارضلعی‌هاست');
    const u = unit(sub(parts[0][2], parts[0][0])), c = mid(parts[0][0], parts[0][2]);
    ends = [sub(c, mul(u, 140)), add(c, mul(u, 140))];
  }
  const [A, B] = ends, yes = isInvariant(parts, (q) => reflect(q, A, B));
  parts.forEach((pp) => L.add(0, area(pp)));
  L.add(0, seg(A, B, { color: C.axis, width: 3 }), label([140, 290], 'آیا این خط، خط تقارن است؟', { w: 340 }));
  parts.forEach((pp) => { const h = clipHalf(pp, A, B, 1); if (h.length > 2) L.add(1, moving(h.map((q) => reflect(q, A, B)), { k: 'fold', a: [...A, ...B] })); });
  L.add(2, label([140, 322], yes ? '✓ بله؛ دو نیمه کاملاً روی هم می‌افتند.' : '✗ خیر؛ دو نیمه روی هم نمی‌افتند.', { w: 380, color: yes ? C.ok : C.image, bold: true }));
  return L.done(280, 345);
}

/* ───────── ۳) تقارن مرکزی ───────── */
const U = 30;
const onGrid = (pts: P[]) => pts.map((q) => mul(q, U));
const CENTRAL: Record<string, { name: string; pts: P[]; c: P }> = { // روی شبکهٔ ۱۲×۱۰
  crown: { name: 'تاج (کتاب)', pts: [[1, 2], [2, 3], [3, 2], [4, 4], [5, 2], [5, 5], [1, 5]], c: [5, 5] },
  hexagon: { name: 'شش‌ضلعی', pts: [[3, 6], [4, 7], [4, 8], [3, 9], [2, 8], [2, 7]], c: [6, 5] },
  triangle: { name: 'مثلث', pts: [[1, 1], [6, 5], [1, 5]], c: [6, 5] },
  lshape: { name: 'شکل L', pts: [[2, 1], [3, 1], [3, 3], [5, 3], [5, 4], [2, 4]], c: [6, 5] },
};
const CHECK = ['parallelogram', 'square', 'rect', 'rhombus', 'hexagon', 'equilateral', 'pentagon', 'octagon', 'circle', 'plus', 'times', 'arrow', 'trapezoid', 'semicircle', 'star'];
const COLORING: [P, string][][] = [
  [[[3, 1], '#86efac'], [[4, 1], '#f472b6'], [[5, 1], '#86efac'], [[6, 1], '#f472b6'], [[4, 2], '#86efac'], [[5, 2], '#f472b6']],
  [[[5, 3], '#fde047'], [[6, 3], '#fde047'], [[7, 3], '#fde047'], [[8, 3], '#fde047'], [[7, 4], '#f87171'], [[8, 4], '#f87171']],
  [[[2, 1], '#7dd3fc'], [[3, 1], '#7dd3fc'], [[2, 2], '#7dd3fc'], [[3, 2], '#7dd3fc'], [[2, 3], '#fde047'], [[2, 4], '#fde047'], [[3, 4], '#fde047']],
];
const spinColors = ['#fdba74', '#bae6fd', '#bae6fd', '#bae6fd', '#bae6fd'];

function central(p: Params): Gen {
  const mode = str(p, 'mode'), L = lesson();
  if (mode === 'mirror') {
    const s = CENTRAL[str(p, 'src')] ?? CENTRAL.crown, S = onGrid(s.pts), c = mul(s.c, U), I = S.map((q) => half(q, c));
    L.add(0, grid(12, 10, U), area(S), dot(c, C.axis), label(add(c, [14, -8]), 'م', { color: C.axis }));
    S.forEach((q) => L.add(0, dot(q)));
    S.forEach((q, i) => { if (dist(q, c) > 1) L.add(1, dash(q, I[i])); L.add(2, dot(I[i], C.image)); });
    L.add(2, moving(I, { k: 'turn', a: [...c] }));
    L.add(0, label([180, 318], 'قرینهٔ شکل را نسبت به نقطهٔ «م» رسم کنید.', { w: 420 }));
    return L.done(360, 340);
  }
  if (mode === 'check') {
    const sh = SHAPES[str(p, 'shape')] ?? SHAPES.parallelogram, parts = place(sh.parts);
    const yes = isInvariant(parts, (q) => half(q, M));
    parts.forEach((pp) => L.add(0, area(pp)));
    L.add(0, dot(M, C.axis), label([140, 290], 'آیا این شکل مرکز تقارن دارد؟', { w: 340 }));
    parts.forEach((pp) => L.add(1, moving(pp.map((q) => half(q, M)), { k: 'turn', a: [...M] })));
    L.add(2, label([140, 322], yes ? '✓ بله؛ با نیم‌دور چرخش روی خودش می‌افتد.' : '✗ خیر؛ بعد از نیم‌دور روی خودش نمی‌افتد.', { w: 400, color: yes ? C.ok : C.image, bold: true }));
    return L.done(280, 345);
  }
  if (mode === 'color') {
    const set = COLORING[Math.round(num(p, 'ex', 1, COLORING.length)) - 1], c: P = [5 * U, 3 * U];
    const cell = ([x, y]: P): P[] => onGrid([[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]]);
    L.add(0, grid(10, 6, U));
    set.forEach(([q, col]) => L.add(0, area(cell(q), { fillColor: col, color: C.ink, width: 1.5 })));
    set.forEach(([q]) => L.add(0, area(cell(q).map((r) => half(r, c)), { fillColor: '#ffffff00', color: C.ink, width: 2 })));
    L.add(0, dot(c, C.axis), label([150, 6 * U + 28], 'طوری رنگ کنید که نقطهٔ مشخص‌شده مرکز تقارن باشد.', { w: 460 }));
    set.forEach(([q, col]) => L.add(1, moving(cell(q).map((r) => half(r, c)), { k: 'turn', a: [...c] }, { fillColor: col, color: C.ink, width: 1.5 })));
    return L.done(300, 6 * U + 45);
  }
  // چرخنده: ده قسمت
  const byAxis = str(p, 'by') === 'axis', sec = (i: number) => sector(M, 110, 36 * i - 18, 36 * i + 18);
  const [A, B] = axisEnds(-18, M, 135);
  for (let i = 0; i < 10; i++) L.add(0, area(sec(i), { fillColor: '#ffffff', color: C.ink, width: 1.5 }));
  spinColors.forEach((col, i) => L.add(0, area(sec(i), { fillColor: col, color: C.ink, width: 1.5 })));
  if (byAxis) L.add(0, seg(A, B, { color: C.axis, width: 3 })); else L.add(0, dot(M, C.axis));
  L.add(0, label([140, 270], byAxis ? 'طوری رنگ کنید که خط، خط تقارن باشد.' : 'طوری رنگ کنید که نقطه، مرکز تقارن باشد.', { w: 420 }));
  spinColors.forEach((col, i) => {
    const s = sec(i), img = s.map((q) => (byAxis ? reflect(q, A, B) : half(q, M)));
    L.add(1, moving(img, byAxis ? { k: 'fold', a: [...A, ...B] } : { k: 'turn', a: [...M] }, { fillColor: col, color: C.ink, width: 1.5 }));
  });
  return L.done(280, 290);
}

/* ───────── ۴) زاویه و نیمساز ───────── */
/** مثلث با دو زاویهٔ پایین A (راست) و B (چپ): ب چپ، آ راست، پ بالا */
function triangle(a: number, b: number, W = 320, maxH = 200) {
  if (a < 10 || b < 10 || a + b > 170) fail('دو زاویه باید دست‌کم ۱۰ و مجموعشان حداکثر ۱۷۰ درجه باشد');
  const ta = Math.tan((a * Math.PI) / 180), tb = Math.tan((b * Math.PI) / 180);
  let x: number, h: number; // رأس بالا نسبت به «ب»
  if (a === 90) { x = 1; h = tb; } else if (b === 90) { x = 0; h = ta; } else { x = ta / (ta + tb); h = x * tb; }
  const minX = Math.min(0, x), maxX = Math.max(1, x), s = Math.min(W / (maxX - minX), maxH / h), ox = 40 - minX * s, oy = 40 + h * s;
  const Bv: P = [ox, oy], Av: P = [ox + s, oy], Pv: P = [ox + x * s, oy - h * s];
  return { A: Av, B: Bv, P: Pv, w: (maxX - minX) * s + 80, h: oy };
}
const deg = (v: number) => `${fd(v)}°`;

function angles(p: Params): Gen {
  const mode = str(p, 'mode'), L = lesson();
  if (mode === 'bisector') {
    const d = Math.round(num(p, 'deg', 10, 180)), len = 190, o: P = [d > 90 ? 40 - len * Math.cos((d * Math.PI) / 180) : 40, 220];
    const a = polar(o, len, 0), c = polar(o, len, d), m = polar(o, len + 25, d / 2);
    L.add(0, seg(o, a, { color: C.shape, width: 3 }), seg(o, c, { color: C.shape, width: 3 }), dot(o, C.ink), angleMark(o, a, c, 30), label(add(o, [0, 26]), 'ب'), label(add(a, [14, 0]), 'آ'), label(polar(o, len + 16, d), 'س'));
    L.add(0, label(polar(o, 52, d > 20 ? d * 0.75 : d / 2), deg(d), { color: C.ink }), label([o[0] + 60, 266], 'نیمساز زاویه را رسم کنید.', { w: 300 }));
    // نیمهٔ بالایی روی نیمساز تا می‌شود و روی نیمهٔ پایینی می‌افتد
    L.add(1, path([o, m], { color: C.axis, width: 2.5 }), label(polar(o, len + 40, d / 2), 'ت', { color: C.axis }));
    L.add(1, moving(sector(o, 120, 0, d / 2), { k: 'fold', a: [...o, ...m] }));
    L.add(2, path(arcPts(o, 62, 0, d / 2), { color: C.image }), path(arcPts(o, 70, d / 2, d), { color: C.image }), label(polar(o, 92, d / 4), deg(d / 2), { color: C.image }), label(polar(o, 100, (d * 3) / 4), deg(d / 2), { color: C.image }));
    L.add(2, math([o[0] + 60, 298], `${fd(d)}° ÷ ${fd(2)} = ${fd(d / 2)}°`, { color: C.ok }));
    const left = Math.min(o[0], c[0]) - 30;
    return L.done(Math.max(360, a[0] - left + 50), 320);
  }
  const a = Math.round(num(p, 'a', 1, 360)), b = Math.round(num(p, 'b', 1, 360));
  if (mode === 'check') {
    const list = [num(p, 'a', 1, 360), num(p, 'b', 1, 360), num(p, 'c', 0, 360), ...(num(p, 'd', 0, 360) ? [num(p, 'd', 0, 360)] : [])], n = list.length, need = n === 3 ? 180 : 360;
    const sum = list.reduce((s, v) => s + v, 0), name = n === 3 ? 'مثلث' : 'چهارضلعی', ok = sum === need && list.every((v) => v > 0 && v < 180);
    L.add(0, label([200, 20], `آیا این‌ها می‌توانند زاویه‌های یک ${name} باشند؟`, { w: 460 }), math([200, 62], list.map(deg).join('  ،  '), { fontSize: 28, w: 400 }));
    L.add(1, math([200, 110], `${list.map((v) => fd(v)).join(' + ')} = ${fd(sum)}°`, { w: 420 }));
    L.add(2, label([200, 155], ok ? `✓ بله؛ مجموع زاویه‌های ${name} ${fd(need)} درجه است.` : `✗ خیر؛ مجموع باید ${fd(need)} درجه باشد${sum === need ? ' و زاویه‌ها کوچک‌تر از ۱۸۰' : ''}.`, { w: 460, color: ok ? C.ok : C.image, bold: true }));
    return L.done(400, 175);
  }
  const t = triangle(a, b), { A, B, P: Q } = t, c = 180 - a - b;
  L.add(0, area([B, A, Q], { fillColor: '#ffffff' }), label(add(A, [16, 8]), 'آ'), label(add(B, [-16, 8]), 'ب'), label(add(Q, [0, -16]), 'پ'));
  if (mode === 'sum') {
    const cols = ['#f9a8d4', '#93c5fd', '#c4b5fd'], vs: [P, P, P, number][] = [[B, A, Q, b], [A, B, Q, a], [Q, A, B, c]];
    const O: P = [t.w / 2, t.h + 150], r = 46;
    // کنار هم روی یک خط: ب از ۰، پ در وسط، آ در آخر
    const starts: Record<number, number> = { 0: 0, 2: b, 1: b + c };
    vs.forEach(([v, x, y, size], i) => {
      const k = corner(v, x, y);
      L.add(0, area(sector(v, r, k.a0, k.a0 + size), { fillColor: cols[i], color: cols[i], width: 1 }));
      let turn = k.a0 - starts[i];
      turn = ((turn + 540) % 360) - 180;
      L.add(1, { ...area(sector(O, r, starts[i], starts[i] + size), { fillColor: cols[i], color: C.ink, width: 1.5 }), anim: { k: 'move' as const, a: [v[0], v[1], O[0], O[1], turn] } });
    });
    L.add(0, label([t.w / 2, t.h + 40], 'سه گوشه را کنار هم بگذارید. مجموعشان چند درجه است؟', { w: 460 }));
    L.add(2, seg([O[0] - 110, O[1]], [O[0] + 110, O[1]], { width: 2.5 }), math([O[0], O[1] + 30], `${fd(b)}° + ${fd(c)}° + ${fd(a)}° = ${fd(180)}°`, { color: C.ok }));
    return L.done(t.w, t.h + 200);
  }
  L.add(0, angleMark(A, B, Q), label(inAngle(A, B, Q, 48), deg(a)), angleMark(B, A, Q), label(add(Q, [0, 0]), ''));
  if (mode === 'unknown') {
    L.add(0, label(inAngle(B, A, Q, 48), deg(b)), angleMark(Q, A, B), label(inAngle(Q, A, B, 46), '؟', { color: C.image }), label([t.w / 2, t.h + 40], 'اندازهٔ زاویهٔ خواسته‌شده را پیدا کنید.', { w: 420 }));
    L.add(1, math([t.w / 2, t.h + 76], `${fd(a)}° + ${fd(b)}° = ${fd(a + b)}°`));
    L.add(2, math([t.w / 2, t.h + 110], `${fd(180)}° − ${fd(a + b)}° = ${fd(c)}°`, { color: C.ok }));
    return L.done(t.w, t.h + 135);
  }
  // با نیمساز «ب»: زاویهٔ محل برخورد
  const u: P = polar([0, 0], 1, b / 2), v = sub(Q, A);
  const k = ((A[0] - B[0]) * v[1] - (A[1] - B[1]) * v[0]) / (u[0] * v[1] - u[1] * v[0]), D = add(B, mul(u, k)), x = 180 - a - b / 2;
  L.add(0, label(polar(B, 70, b * 0.24), deg(b)), dash(B, add(D, mul(u, 45)), { color: C.axis }), label(add(D, mul(u, 62)), 'س', { color: C.axis }), angleMark(D, A, B, 18, C.image), label(inAngle(D, A, B, 36), '؟', { color: C.image }));
  L.add(0, label([t.w / 2, t.h + 40], '«ب س» نیمساز زاویهٔ «ب» است.', { w: 420 }), label([t.w / 2, t.h + 68], 'زاویهٔ خواسته‌شده چند درجه است؟', { w: 420 }));
  L.add(1, math([t.w / 2, t.h + 106], `${fd(b)}° ÷ ${fd(2)} = ${fd(b / 2)}°`));
  L.add(2, math([t.w / 2, t.h + 140], `${fd(180)}° − (${fd(a)}° + ${fd(b / 2)}°) = ${fd(x)}°`, { color: C.ok }));
  return L.done(t.w, t.h + 165);
}

/* ───────── ۵) ویژگی‌های چندضلعی‌ها ───────── */
interface Quad { name: string; pts: P[]; eq: number[]; par: number[]; axes: [P, P][] }
const K = 1.3; // بزرگ‌نمایی تا عددهای زاویه و قطر روی هم نیفتند
const O: P = [200, 165];
const q = (pts: P[]) => pts.map((v) => add(mul(v, K), O));
const lineAt = (d: number, half_ = 135): [P, P] => axisEnds(d, O, half_ * K);
const QUADS: Record<string, Quad> = { // eq/par: برای هر ضلع، تعداد نشانهٔ تساوی/توازی (۰ = ندارد)
  square: { name: 'مربع', pts: q(rectP(160, 160)), eq: [1, 1, 1, 1], par: [1, 2, 1, 2], axes: [lineAt(90, 100), lineAt(0, 100), lineAt(45, 115), lineAt(135, 115)] },
  rect: { name: 'مستطیل', pts: q(rectP(220, 120)), eq: [1, 2, 1, 2], par: [1, 2, 1, 2], axes: [lineAt(90), lineAt(0)] },
  rhombus: { name: 'لوزی', pts: q([[0, -115], [92, 0], [0, 115], [-92, 0]]), eq: [1, 1, 1, 1], par: [1, 2, 1, 2], axes: [lineAt(90, 122), lineAt(0, 100)] },
  parallelogram: { name: 'متوازی‌الاضلاع', pts: q([[-75, -65], [125, -65], [75, 65], [-125, 65]]), eq: [1, 2, 1, 2], par: [1, 2, 1, 2], axes: [] },
  trapezoid: { name: 'ذوزنقهٔ متساوی‌الساقین', pts: q([[-60, -65], [60, -65], [120, 65], [-120, 65]]), eq: [0, 1, 0, 1], par: [1, 0, 1, 0], axes: [lineAt(90)] },
};
const quadOpts = Object.entries(QUADS).map(([k, s]) => [k, s.name] as [string, string]);
const names4 = ['آ', 'ب', 'پ', 'ت'];
/** ویژگی‌های جدول کتاب: توازی، تساوی، نصف‌کردن قطرها، نیمساز بودن قطرها */
export const TABLE_FACTS: Record<string, boolean[]> = { square: [true, true, true, true], rhombus: [true, true, true, true], rect: [true, true, true, false], parallelogram: [true, true, true, false] };

function polygons(p: Params): Gen {
  const mode = str(p, 'mode'), L = lesson();
  if (mode === 'table') {
    const kinds = ['square', 'rhombus', 'rect', 'parallelogram'], rows = ['ضلع‌های روبه‌رو موازی‌اند', 'ضلع‌های روبه‌رو مساوی‌اند', 'قطرها یکدیگر را نصف می‌کنند', 'قطرها زاویه‌ها را نصف می‌کنند'];
    const cw = 130, ch = 46, fw = 260;
    // ستون‌ها از راست به چپ: ویژگی، مربع، لوزی، مستطیل، متوازی‌الاضلاع
    const cols = [...kinds].reverse();
    L.add(0, tbl(0, 0, [cols.map((k) => QUADS[k].name), ...rows.map(() => cols.map(() => ''))], cw, ch), tbl(cols.length * cw, 0, [['ویژگی شکل'], ...rows.map((r) => [r])], fw, ch));
    kinds.forEach((k, j) => TABLE_FACTS[k].forEach((yes, i) => L.add(j + 1, label([cw * (cols.length - 1 - j) + cw / 2, ch * (i + 1) + ch / 2], yes ? '✓' : '✗', { fontSize: 28, color: yes ? C.ok : C.image }))));
    return L.done(cols.length * cw + fw, ch * 5);
  }
  const s = QUADS[str(p, 'kind')] ?? QUADS.square, v = s.pts;
  L.add(0, area(v, { fillColor: '#ffffff' }));
  v.forEach((pt, i) => L.add(0, label(add(pt, mul(unit(sub(pt, O)), 20)), names4[i])));
  if (mode === 'sum') {
    const sizes = v.map((pt, i) => corner(pt, v[(i + 3) % 4], v[(i + 1) % 4])), cols = ['#f9a8d4', '#93c5fd', '#86efac', '#c4b5fd'];
    const c2: P = [200, 500];
    let at = 0;
    sizes.forEach((k, i) => {
      L.add(0, area(sector(v[i], 34, k.a0, k.a0 + k.size), { fillColor: cols[i], color: cols[i], width: 1 }));
      const turn = ((k.a0 - at + 540) % 360) - 180;
      L.add(3, { ...area(sector(c2, 52, at, at + k.size), { fillColor: cols[i], color: C.ink, width: 1.5 }), anim: { k: 'move' as const, a: [v[i][0], v[i][1], c2[0], c2[1], turn] } });
      at += k.size;
    });
    L.add(0, label([200, 340], 'مجموع زاویه‌های این چهارضلعی چند درجه است؟', { w: 440 }));
    L.add(1, seg(v[0], v[2], { color: C.axis, width: 2.5 }), math(center([v[0], v[1], v[2]]), deg(180), { w: 90, color: C.axis }), math(center([v[0], v[2], v[3]]), deg(180), { w: 90, color: C.axis }));
    L.add(2, math([200, 378], `${fd(180)}° + ${fd(180)}° = ${fd(360)}°`, { color: C.ok }));
    L.add(3, label([200, 578], 'چهار گوشه کنار هم یک دور کامل می‌سازند.', { w: 440 }));
    return L.done(400, 600);
  }
  L.add(0, label([200, 345], `ویژگی‌های ${s.name} را پیدا کنید.`, { w: 380 }));
  const caption = (step: number, i: number, t: string) => L.add(step, label([200, 377 + i * 30], t, { w: 440, color: C.ok }));
  const side = (i: number): [P, P] => [v[i], v[(i + 1) % 4]];
  s.eq.forEach((n, i) => { if (n) L.add(1, ...ticks(...side(i), n)); });
  caption(1, 0, str(p, 'kind') === 'square' || str(p, 'kind') === 'rhombus' ? 'هر چهار ضلع مساوی‌اند.' : str(p, 'kind') === 'trapezoid' ? 'دو ساق مساوی‌اند.' : 'ضلع‌های روبه‌رو مساوی‌اند.');
  s.par.forEach((n, i) => { if (n) L.add(2, ...arrows(...side(i), n)); });
  caption(2, 1, str(p, 'kind') === 'trapezoid' ? 'فقط دو ضلع (قاعده‌ها) موازی‌اند.' : 'ضلع‌های روبه‌رو موازی‌اند.');
  v.forEach((pt, i) => {
    const a = v[(i + 3) % 4], b = v[(i + 1) % 4], size = Math.round(corner(pt, a, b).size);
    // در مربع و لوزی قطر روی نیمساز است؛ عدد زاویه کمی کنار قطر می‌نشیند
    const u = unit(sub(O, pt)), off = str(p, 'kind') === 'square' || str(p, 'kind') === 'rhombus' ? 17 : 0;
    L.add(3, angleMark(pt, a, b, 24, C.image), label(add(inAngle(pt, a, b, 52), mul([u[1], -u[0]], off)), deg(size), { fontSize: 16, color: C.image }));
  });
  caption(3, 2, str(p, 'kind') === 'square' || str(p, 'kind') === 'rect' ? 'هر چهار زاویه قائمه‌اند.' : str(p, 'kind') === 'trapezoid' ? 'زاویه‌های کنار هر قاعده مساوی‌اند.' : 'زاویه‌های روبه‌رو مساوی‌اند.');
  const X = (() => { const [a, , c, d] = v, b = v[1], r = sub(c, a), t = sub(d, b); return add(a, mul(r, ((b[0] - a[0]) * t[1] - (b[1] - a[1]) * t[0]) / (r[0] * t[1] - r[1] * t[0]))); })();
  L.add(4, seg(v[0], v[2], { color: C.axis, width: 2 }), seg(v[1], v[3], { color: C.axis, width: 2 }), dot(X, C.axis));
  const len = v.map((pt) => dist(pt, X) / (40 * K));
  v.forEach((pt, i) => { const m = add(pt, mul(sub(X, pt), 0.66)), u = unit(sub(pt, X)); L.add(4, label(add(m, mul([-u[1], u[0]], 14)), fd(Math.round(len[i] * 10) / 10), { fontSize: 16, color: C.axis })); });
  const bisect = str(p, 'kind') !== 'trapezoid';
  const perp = str(p, 'kind') === 'square' || str(p, 'kind') === 'rhombus';
  if (perp) L.add(4, angleMark(X, v[0], v[1], 18, C.axis));
  caption(4, 3, bisect ? `قطرها یکدیگر را نصف می‌کنند${perp ? '؛' : '.'}` : 'قطرها مساوی‌اند، ولی یکدیگر را نصف نمی‌کنند.');
  if (perp) caption(4, 4, 'بر هم عمودند و نیمساز زاویه‌ها هستند.');
  s.axes.forEach((e) => L.add(5, dash(...e, { color: C.ok, width: 2.5 })));
  caption(5, perp ? 5 : 4, s.axes.length ? `تعداد خط‌های تقارن: ${fd(s.axes.length)}` : 'خط تقارن ندارد، ولی مرکز تقارن دارد.');
  return L.done(400, perp ? 550 : 525);
}

export const SYMMETRY_TOOLS: MathTool[] = [
  { id: 'sym-own', group: GROUP, title: 'تقارن دلخواه (شکل و خط خودم)', custom: 'symmetry', fields: [] },
  { id: 'sym-image', group: GROUP, title: 'قرینه‌یابی', hint: 'قرینهٔ نقطه، پاره‌خط یا شکل نسبت به خط. برای «شکل دلخواه» رأس‌ها را به ترتیب روی صفحهٔ کوچک بزنید.', gen: findImage, fields: [
    sel('shape', 'شکل', 'triangle', [['point', 'نقطه'], ['segment', 'پاره‌خط'], ['triangle', 'مثلث'], ['lshape', 'شکل شکسته (کتاب)'], ['arrow', 'فلش'], ['custom', 'شکل دلخواه']]),
    sel('axis', 'خط تقارن', 'v', [['v', 'عمودی'], ['h', 'افقی'], ['d', 'مورب']]),
    sel('method', 'روش', 'count', [['count', 'شمردن خانه‌ها'], ['ruler', 'گونیا و خط‌کش']]),
    { key: 'pts', label: 'رأس‌ها', type: 'grid', def: '1,1;5,2;2,5', showIf: when('shape', 'custom') }] },
  { id: 'sym-axial', group: GROUP, title: 'تقارن محوری', gen: axial, fields: [
    sel('mode', 'فعالیت', 'lines', [['lines', 'رسم خط‌های تقارن'], ['check', 'آیا این خط، خط تقارن است؟'], ['half', 'نیمهٔ دیگر را بکشید']]),
    sel('shape', 'شکل', 'square', shapeOpts),
    sel('line', 'کدام خط؟', 'v', [['v', 'عمودی'], ['h', 'افقی'], ['d1', 'مورب /'], ['d2', 'مورب \\'], ['diag', 'قطر شکل (چهارضلعی)']], when('mode', 'check'))] },
  { id: 'sym-central', group: GROUP, title: 'تقارن مرکزی', gen: central, fields: [
    sel('mode', 'فعالیت', 'mirror', [['mirror', 'قرینه نسبت به نقطه'], ['check', 'آیا مرکز تقارن دارد؟'], ['color', 'رنگ‌آمیزی روی شبکه'], ['spin', 'رنگ‌آمیزی چرخنده']]),
    sel('src', 'شکل', 'crown', Object.entries(CENTRAL).map(([k, s]) => [k, s.name] as [string, string]), when('mode', 'mirror')),
    sel('shape', 'شکل', 'parallelogram', CHECK.map((k) => [k, SHAPES[k].name] as [string, string]), when('mode', 'check')),
    nf('ex', 'شمارهٔ تمرین', 1, 1, 3, when('mode', 'color')),
    sel('by', 'نسبت به', 'point', [['point', 'نقطه (مرکز تقارن)'], ['axis', 'خط (خط تقارن)']], when('mode', 'spin'))] },
  { id: 'sym-angle', group: GROUP, title: 'زاویه و نیمساز', gen: angles, fields: [
    sel('mode', 'فعالیت', 'bisector', [['bisector', 'نیمساز زاویه'], ['sum', 'مجموع زاویه‌های مثلث'], ['unknown', 'زاویهٔ مجهول مثلث'], ['unknownb', 'زاویهٔ مجهول با نیمساز'], ['check', 'آیا این زاویه‌ها درست‌اند؟']]),
    nf('deg', 'اندازهٔ زاویه', 80, 10, 180, when('mode', 'bisector')),
    nf('a', 'زاویهٔ «آ»', 30, 1, 360, when('mode', 'sum', 'unknown', 'unknownb', 'check')),
    nf('b', 'زاویهٔ «ب»', 60, 1, 360, when('mode', 'sum', 'unknown', 'unknownb', 'check')),
    nf('c', 'زاویهٔ سوم', 90, 0, 360, when('mode', 'check')),
    nf('d', 'زاویهٔ چهارم (۰ = مثلث)', 0, 0, 360, when('mode', 'check'))] },
  { id: 'sym-poly', group: GROUP, title: 'ویژگی‌های چندضلعی‌ها', gen: polygons, fields: [
    sel('mode', 'فعالیت', 'props', [['props', 'ویژگی‌های چهارضلعی'], ['sum', 'مجموع زاویه‌های چهارضلعی'], ['table', 'جدول ویژگی‌ها']]),
    sel('kind', 'شکل', 'square', quadOpts, when('mode', 'props', 'sum'))] },
];

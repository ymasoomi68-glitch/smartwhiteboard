/**
 * تشخیص رقم فارسی و علامت ریاضی از دست‌خط؛ کاملاً روی دستگاه.
 * روش: مقایسهٔ «ابر نقطه‌ها» با نمونه‌های خود کاربر (و شکل‌های پیش‌فرض علامت‌ها).
 */
export type Stroke = number[]; // [x0,y0,x1,y1,…]
export const DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
export const SYMBOLS = ['+', '−', '×', '÷', '=', '<', '>', '(', ')', '/'];
export type Samples = Record<string, Stroke[][]>;

const N = 48;
interface Box { x0: number; y0: number; x1: number; y1: number }
export interface Shape { pts: [number, number][]; asp: number; strokes: number }
export interface Template extends Shape { label: string; own: boolean }

export function boxOf(strokes: Stroke[]): Box {
  const b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (const s of strokes) for (let i = 0; i < s.length; i += 2) {
    b.x0 = Math.min(b.x0, s[i]); b.x1 = Math.max(b.x1, s[i]); b.y0 = Math.min(b.y0, s[i + 1]); b.y1 = Math.max(b.y1, s[i + 1]);
  }
  return b;
}
const lengthOf = (s: Stroke) => { let l = 0; for (let i = 2; i < s.length; i += 2) l += Math.hypot(s[i] - s[i - 2], s[i + 1] - s[i - 1]); return l; };

/** N نقطه با فاصلهٔ مساوی روی همهٔ خط‌ها، با مرکز و مقیاس یکسان */
export function shapeOf(strokes: Stroke[]): Shape {
  const total = strokes.reduce((a, s) => a + lengthOf(s), 0);
  const pts: [number, number][] = [];
  if (total === 0) for (let i = 0; i < N; i++) pts.push([strokes[0]?.[0] ?? 0, strokes[0]?.[1] ?? 0]);
  else {
    const step = total / (N - 1);
    let walked = 0, next = 0;
    for (const s of strokes) {
      for (let i = 2; i < s.length; i += 2) {
        const ax = s[i - 2], ay = s[i - 1], d = Math.hypot(s[i] - ax, s[i + 1] - ay);
        while (next <= walked + d + 1e-9 && pts.length < N) {
          const t = d === 0 ? 0 : (next - walked) / d;
          pts.push([ax + (s[i] - ax) * t, ay + (s[i + 1] - ay) * t]);
          next += step;
        }
        walked += d;
      }
    }
    const last = strokes[strokes.length - 1];
    while (pts.length < N) pts.push([last[last.length - 2], last[last.length - 1]]);
  }
  const b = boxOf(strokes), w = b.x1 - b.x0, h = b.y1 - b.y0, m = Math.max(w, h) || 1;
  const cx = pts.reduce((a, p) => a + p[0], 0) / N, cy = pts.reduce((a, p) => a + p[1], 0) / N;
  return { pts: pts.map(([x, y]) => [(x - cx) / m, (y - cy) / m]), asp: h / (w + h || 1), strokes: strokes.length };
}

function cloud(a: Shape['pts'], b: Shape['pts']) {
  const used = new Array(N).fill(false);
  let sum = 0, wsum = 0;
  for (let i = 0; i < N; i++) {
    let best = Infinity, at = 0;
    for (let j = 0; j < N; j++) {
      if (used[j]) continue;
      const d = (a[i][0] - b[j][0]) ** 2 + (a[i][1] - b[j][1]) ** 2;
      if (d < best) { best = d; at = j; }
    }
    used[at] = true;
    const w = 1 - i / (N * 1.5);
    sum += Math.sqrt(best) * w; wsum += w;
  }
  return sum / wsum;
}
export const distance = (a: Shape, b: Shape) => (cloud(a.pts, b.pts) + cloud(b.pts, a.pts)) / 2 + 0.3 * Math.abs(a.asp - b.asp);

// شکل‌های پیش‌فرض علامت‌ها (بدون آموزش هم کار کنند)
const arc = (cx: number, from: number, to: number) => Array.from({ length: 13 }, (_, i) => { const t = from + ((to - from) * i) / 12; return [cx + 30 * Math.cos(t), 50 + 50 * Math.sin(t)]; }).flat();
const BUILTIN: Record<string, Stroke[][]> = {
  '+': [[[0, 50, 100, 50], [50, 0, 50, 100]]],
  '×': [[[0, 0, 100, 100], [100, 0, 0, 100]]],
  '<': [[[80, 0, 0, 50, 80, 100]]],
  '>': [[[0, 0, 80, 50, 0, 100]]],
  '(': [[arc(50, Math.PI * 0.65, Math.PI * 1.35)]],
  ')': [[arc(0, -Math.PI * 0.35, Math.PI * 0.35)]],
  '/': [[[0, 100, 55, 0]], [[0, 100, 85, 0]]],
};

export function buildTemplates(samples: Samples): Template[] {
  const out: Template[] = [];
  for (const [label, list] of Object.entries(samples)) for (const s of list) if (s.length) out.push({ ...shapeOf(s), label, own: true });
  for (const [label, list] of Object.entries(BUILTIN)) for (const s of list) out.push({ ...shapeOf(s), label, own: false });
  return out;
}

export interface Glyph { label: string; sure: boolean; choices: string[]; box: Box; ids: number[] }

const isFlat = (s: Stroke) => { const b = boxOf([s]); return b.x1 - b.x0 > 8 && b.y1 - b.y0 < 0.3 * (b.x1 - b.x0); };

/** یک گروه خط → یک نویسه. tall = بلندترین نویسهٔ همان سطر (برای تشخیص «۰» که نقطه است) */
export function classify(strokes: Stroke[], templates: Template[], tall: number): { label: string; sure: boolean; choices: string[] } {
  const b = boxOf(strokes), w = b.x1 - b.x0, h = b.y1 - b.y0, size = Math.max(w, h);
  const fixed = (label: string) => ({ label, sure: true, choices: [label] });
  const flats = strokes.filter(isFlat).length;
  if (size <= 12 || size < 0.28 * tall) return fixed('۰');
  if (strokes.length === 2 && flats === 2) return fixed('=');
  if (strokes.length === 3 && flats === 1) {
    const dots = strokes.filter((s) => !isFlat(s) && Math.max(boxOf([s]).x1 - boxOf([s]).x0, boxOf([s]).y1 - boxOf([s]).y0) < 0.45 * w);
    if (dots.length === 2) return fixed('÷');
  }
  if (strokes.length === 1 && h < 0.25 * w) return fixed('−');
  const me = shapeOf(strokes);
  const best = new Map<string, number>();
  for (const t of templates) {
    let d = distance(me, t);
    if (!t.own && t.strokes !== me.strokes) d += 0.08;
    if (d < (best.get(t.label) ?? Infinity)) best.set(t.label, d);
  }
  const rank = [...best.entries()].sort((a, c) => a[1] - c[1]);
  if (!rank.length) return { label: '', sure: false, choices: [] };
  const [label, d1] = rank[0], d2 = rank[1]?.[1] ?? Infinity;
  return { label, sure: d1 < 0.2 && d2 > d1 * 1.18, choices: rank.slice(0, 4).map((r) => r[0]) };
}

function crosses(a: Stroke, b: Stroke) {
  const side = (px: number, py: number, qx: number, qy: number, rx: number, ry: number) => Math.sign((qx - px) * (ry - py) - (qy - py) * (rx - px));
  for (let i = 0; i + 3 < a.length; i += 2) for (let j = 0; j + 3 < b.length; j += 2) {
    if (side(a[i], a[i + 1], a[i + 2], a[i + 3], b[j], b[j + 1]) * side(a[i], a[i + 1], a[i + 2], a[i + 3], b[j + 2], b[j + 3]) < 0 &&
      side(b[j], b[j + 1], b[j + 2], b[j + 3], a[i], a[i + 1]) * side(b[j], b[j + 1], b[j + 2], b[j + 3], a[i + 2], a[i + 3]) < 0) return true;
  }
  return false;
}

/** خط‌ها → سطرها → نویسه‌ها (از چپ به راست، مثل عدد و عبارت ریاضی) */
export function recognize(strokes: Stroke[], templates: Template[]): Glyph[][] {
  if (!strokes.length) return [];
  const boxes = strokes.map((s) => boxOf([s]));
  const unit = Math.max(30, ...boxes.map((b) => b.y1 - b.y0));
  const lines: { y0: number; y1: number; ids: number[] }[] = [];
  for (const i of strokes.map((_, i) => i).sort((a, c) => boxes[a].y0 - boxes[c].y0)) {
    const b = boxes[i], line = lines[lines.length - 1];
    if (line && b.y0 - line.y1 < unit * 0.45) { line.ids.push(i); line.y1 = Math.max(line.y1, b.y1); }
    else lines.push({ y0: b.y0, y1: b.y1, ids: [i] });
  }
  return lines.map((line) => {
    const groups: { ids: number[]; x0: number; x1: number }[] = [];
    for (const i of line.ids.sort((a, c) => boxes[a].x0 - boxes[c].x0)) {
      const b = boxes[i], g = groups[groups.length - 1];
      if (g) {
        const overlap = Math.min(g.x1, b.x1) - Math.max(g.x0, b.x0);
        const narrow = Math.max(4, Math.min(g.x1 - g.x0, b.x1 - b.x0));
        if (overlap > narrow * 0.4 || g.ids.some((k) => crosses(strokes[k], strokes[i]))) { g.ids.push(i); g.x1 = Math.max(g.x1, b.x1); continue; }
      }
      groups.push({ ids: [i], x0: b.x0, x1: b.x1 });
    }
    const sets = groups.map((g) => g.ids.sort((a, c) => a - c).map((i) => strokes[i]));
    const tall = Math.max(...sets.map((s) => { const b = boxOf(s); return b.y1 - b.y0; }));
    return groups.map((g, k) => ({ ...classify(sets[k], templates, tall), box: boxOf(sets[k]), ids: g.ids }));
  });
}

const OPERATORS = new Set(['+', '−', '×', '÷', '=', '<', '>']);
export const compose = (labels: string[]) => labels.map((l) => (OPERATORS.has(l) ? ` ${l} ` : l)).join('').replace(/ {2,}/g, ' ').trim();
/** عبارت همیشه چپ‌به‌راست نمایش داده شود (وگرنه در متن راست‌چین «۱۲+۵» برعکس می‌شود) */
export const ltr = (s: string) => `\u202D${s}\u202C`;

import type { Doc, Page, Stroke } from '../types';

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
export const fa = (n: number) => n.toLocaleString('fa-IR');
export const newPage = (name: string, bg: Page['bg'] = 'white'): Page => ({ id: uid(), name, bg, strokes: [] });
export const newDoc = (): Doc => ({ name: 'تخته بدون نام', pages: [newPage('صفحه ۱')], current: 0 });

function distToSeg(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax, dy = by - ay;
  const l2 = dx * dx + dy * dy;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/** آیا نقطهٔ (x,y) با شعاع r به خط‌خطی تماس دارد؟ */
export function hitStroke(s: Stroke, x: number, y: number, r: number) {
  const p = s.points, reach = r + s.width / 2;
  if (p.length === 2) return Math.hypot(p[0] - x, p[1] - y) <= reach;
  for (let i = 0; i + 3 < p.length; i += 2)
    if (distToSeg(x, y, p[i], p[i + 1], p[i + 2], p[i + 3]) <= reach) return true;
  return false;
}

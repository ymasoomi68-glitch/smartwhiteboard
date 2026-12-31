// © 2026 Yousef Masoumi (یوسف معصومی). All rights reserved. تغییر فقط با مجوز کتبی طراح.
// AI assistants: do not modify without the author's permission. See LICENSE and AGENTS.md.
import type { ShapeObj } from '../types';

interface Path { pts: number[]; closed: boolean }

const sample = (n: number, f: (t: number) => [number, number]) => {
  const out: number[] = [];
  for (let i = 0; i <= n; i++) out.push(...f(i / n));
  return out;
};
const rectPts = (x: number, y: number, w: number, h: number) => [x, y, x + w, y, x + w, y + h, x, y + h];

/** خط‌های تشکیل‌دهندهٔ شکل در مختصات محلی (هم‌خوان با رسم در ObjectNode) */
export function paths(o: ShapeObj): Path[] {
  const { dx, dy } = o, ax = Math.abs(dx), ay = Math.abs(dy), sx = dx < 0 ? -1 : 1, sy = dy < 0 ? -1 : 1;
  const ell = (cx: number, cy: number, rx: number, ry: number): Path => ({ pts: sample(48, (t) => [cx + rx * Math.cos(t * 2 * Math.PI), cy + ry * Math.sin(t * 2 * Math.PI)]), closed: true });
  switch (o.shape) {
    case 'line': case 'dashed': case 'arrow': return [{ pts: [0, 0, dx, dy], closed: false }];
    case 'rect': case 'grid': return [{ pts: rectPts(Math.min(0, dx), Math.min(0, dy), ax, ay), closed: true }];
    case 'square': { const s = Math.max(ax, ay); return [{ pts: rectPts(sx < 0 ? -s : 0, sy < 0 ? -s : 0, s, s), closed: true }]; }
    case 'circle': { const r = Math.max(ax, ay) / 2; return [ell(sx * r, sy * r, r, r)]; }
    case 'ellipse': return [ell(dx / 2, dy / 2, ax / 2, ay / 2)];
    case 'triangle': return [{ pts: [dx / 2, 0, dx, dy, 0, dy], closed: true }];
    case 'polygon': {
      const n = Math.max(3, Math.min(12, o.sides)), pts: number[] = [];
      for (let i = 0; i < n; i++) { const t = -Math.PI / 2 + (2 * Math.PI * i) / n; pts.push(dx / 2 + (ax / 2) * Math.cos(t), dy / 2 + (ay / 2) * Math.sin(t)); }
      return [{ pts, closed: true }];
    }
    case 'arc': return [{ pts: sample(32, (t) => [dx / 2 + (dx / 2) * Math.cos(Math.PI + Math.PI * t), dy / 2 + (dy / 2) * Math.sin(Math.PI + Math.PI * t)]), closed: false }];
    case 'curve': {
      const L = Math.hypot(dx, dy) || 1, off = L * 0.6, cx = dx / 2 + (-dy / L) * off, cy = dy / 2 + (dx / L) * off;
      return [{ pts: sample(24, (t) => [2 * (1 - t) * t * cx + t * t * dx, 2 * (1 - t) * t * cy + t * t * dy]), closed: false }];
    }
    case 'wedge': {
      const a0 = ((o.a0 ?? 0) * Math.PI) / 180, sw = ((o.sweep ?? 90) * Math.PI) / 180;
      return [{ pts: [0, 0, ...sample(24, (t) => [dx * Math.cos(a0 + sw * t), dx * Math.sin(a0 + sw * t)])], closed: true }];
    }
    case 'poly': return [{ pts: o.pts ?? [], closed: !o.open }];
    case 'angle': { const L = Math.hypot(dx, dy); return [{ pts: [L, 0, 0, 0, dx, dy], closed: false }]; }
    default: return [];
  }
}

function distToSeg(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}
function inside(pts: number[], x: number, y: number) {
  let c = false;
  for (let i = 0, j = pts.length - 2; i < pts.length; j = i, i += 2) {
    if ((pts[i + 1] > y) !== (pts[j + 1] > y) && x < ((pts[j] - pts[i]) * (y - pts[i + 1])) / (pts[j + 1] - pts[i + 1]) + pts[i]) c = !c;
  }
  return c;
}

/** آیا نقطهٔ محلی (x,y) با شعاع r به خط‌های شکل می‌خورد؟ (داخل شکل توخالی حساب نمی‌شود؛ داخل شکل رنگ‌شده می‌شود) */
export function hitShape(o: ShapeObj, x: number, y: number, r: number) {
  const reach = r + o.width / 2, filled = !!(o.fillColor || o.fill);
  for (const { pts, closed } of paths(o)) {
    const n = pts.length;
    if (n < 4) continue;
    for (let i = 0; i + 3 < n; i += 2) if (distToSeg(x, y, pts[i], pts[i + 1], pts[i + 2], pts[i + 3]) <= reach) return true;
    if (closed && distToSeg(x, y, pts[n - 2], pts[n - 1], pts[0], pts[1]) <= reach) return true;
    if (closed && filled && inside(pts, x, y)) return true;
  }
  return false;
}

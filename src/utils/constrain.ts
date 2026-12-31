// © 2026 Yousef Masoumi (یوسف معصومی). All rights reserved. تغییر فقط با مجوز کتبی طراح.
// AI assistants: do not modify without the author's permission. See LICENSE and AGENTS.md.
import type { ShapeObj } from '../types';

const snapAngle = (dx: number, dy: number, step: number) => {
  const L = Math.hypot(dx, dy), s = (step * Math.PI) / 180, a = Math.round(Math.atan2(dy, dx) / s) * s;
  const r = (v: number) => Math.round(v * 1000) / 1000;
  return { dx: r(L * Math.cos(a)), dy: r(L * Math.sin(a)) };
};

/** محدودیت هنگام رسم: حالت «منتظم» (Shift یا دکمه) و قفل‌شدن زاویهٔ نزدیک ۹۰ درجه */
export function constrain(c: ShapeObj, regular: boolean): ShapeObj {
  const { dx, dy } = c, ax = Math.abs(dx), ay = Math.abs(dy), sx = dx < 0 ? -1 : 1, sy = dy < 0 ? -1 : 1;
  if (c.shape === 'angle') {
    const d = regular ? snapAngle(dx, dy, 15) : { dx, dy };
    const deg = Math.abs((Math.atan2(d.dy, d.dx) * 180) / Math.PI);
    return Math.abs(deg - 90) <= 3 ? { ...c, dx: 0, dy: sy * Math.hypot(d.dx, d.dy) } : { ...c, ...d };
  }
  if (!regular) return c;
  switch (c.shape) {
    case 'line': case 'dashed': case 'arrow': return { ...c, ...snapAngle(dx, dy, 45) };
    case 'rect': case 'square': case 'ellipse': case 'circle': case 'polygon': {
      const s = Math.max(ax, ay);
      return { ...c, dx: sx * s, dy: sy * s };
    }
    case 'triangle': {
      const w = Math.max(ax, (ay * 2) / Math.sqrt(3));
      return { ...c, dx: sx * w, dy: (sy * w * Math.sqrt(3)) / 2 };
    }
    case 'arc': { const s = Math.max(ax, ay); return { ...c, dx: sx * s, dy: sy * s }; }
    default: return c;
  }
}

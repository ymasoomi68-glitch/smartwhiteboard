// © 2026 Yousef Masoumi (یوسف معصومی). All rights reserved. تغییر فقط با مجوز کتبی طراح.
// AI assistants: do not modify without the author's permission. See LICENSE and AGENTS.md.
import { Shape } from 'react-konva';
import type { Bg, View } from '../../types';

export interface Paper { x: number; y: number; w: number; h: number; bg: Bg }
export const BOARD_GREY = '#cbd5e1';

/** طرح یک برگه در مستطیل (0,0,w,h)؛ s بزرگ‌نمایی است تا ضخامت خط‌ها ثابت دیده شود */
export function drawPaper(c: CanvasRenderingContext2D, bg: Bg, w: number, h: number, s: number) {
  c.save();
  c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
  c.beginPath(); c.rect(0, 0, w, h); c.clip();
  const lines = (step: number, color: string, lw: number, horiz = true, vert = true) => {
    c.strokeStyle = color; c.lineWidth = lw / s; c.beginPath();
    if (vert) for (let x = step; x < w; x += step) { c.moveTo(x, 0); c.lineTo(x, h); }
    if (horiz) for (let y = step; y < h; y += step) { c.moveTo(0, y); c.lineTo(w, y); }
    c.stroke();
  };
  switch (bg) {
    case 'grid': lines(40, '#dbe4ee', 1); break;
    case 'math': lines(30, '#a9cdea', 1); lines(150, '#6fa8d6', 1.4); break;
    case 'ruled': lines(48, '#c3cfdc', 1, true, false); break;
    case 'handwriting':
      lines(72, '#8fa3b8', 1.2, true, false);
      c.setLineDash([6 / s, 6 / s]); lines(36, '#c5d0dc', 1, true, false); c.setLineDash([]);
      break;
    case 'dots':
      c.fillStyle = '#9aa9bb';
      for (let x = 40; x < w; x += 40)
        for (let y = 40; y < h; y += 40) { c.beginPath(); c.arc(x, y, 1.8 / s, 0, 6.2832); c.fill(); }
      break;
    case 'axes': {
      // مبدأ وسط برگه
      const ox = Math.round(w / 100) * 50, oy = Math.round(h / 100) * 50;
      c.strokeStyle = '#e3eaf2'; c.lineWidth = 1 / s; c.beginPath();
      for (let x = ox % 50; x < w; x += 50) { c.moveTo(x, 0); c.lineTo(x, h); }
      for (let y = oy % 50; y < h; y += 50) { c.moveTo(0, y); c.lineTo(w, y); }
      c.stroke();
      c.strokeStyle = '#334155'; c.lineWidth = 2 / s; c.beginPath();
      c.moveTo(0, oy); c.lineTo(w, oy); c.moveTo(ox, 0); c.lineTo(ox, h); c.stroke();
      break;
    }
  }
  c.restore();
}

interface Props { papers: Paper[]; view: View; w: number; h: number }

export default function Background({ papers, view, w, h }: Props) {
  return (
    <Shape
      listening={false}
      sceneFunc={(kctx, shape) => {
        const c = (kctx as unknown as { _context: CanvasRenderingContext2D })._context;
        // از خود بوم خوانده می‌شود تا هنگام زوم دوانگشتی هم زمینه درست رسم شود
        const st = shape.getStage();
        const s = st ? st.scaleX() : view.scale;
        const x0 = -(st ? st.x() : view.x) / s, y0 = -(st ? st.y() : view.y) / s;
        c.fillStyle = BOARD_GREY;
        c.fillRect(x0, y0, w / s, h / s);
        for (const p of papers) {
          if (p.bg === 'pdf') continue; // صفحهٔ PDF را لایهٔ خودش می‌کشد
          c.save(); c.translate(p.x, p.y); drawPaper(c, p.bg, p.w, p.h, s); c.restore();
        }
      }}
    />
  );
}

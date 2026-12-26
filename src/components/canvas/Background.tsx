import { Shape } from 'react-konva';
import type { Bg, View } from '../../types';

interface Props { bg: Bg; view: View; w: number; h: number }

export default function Background({ bg, view, w, h }: Props) {
  return (
    <Shape
      listening={false}
      sceneFunc={(kctx, shape) => {
        const c = (kctx as unknown as { _context: CanvasRenderingContext2D })._context;
        // از خود بوم خوانده می‌شود تا هنگام زوم دوانگشتی هم زمینه درست رسم شود
        const st = shape.getStage();
        const s = st ? st.scaleX() : view.scale;
        const x0 = -(st ? st.x() : view.x) / s, y0 = -(st ? st.y() : view.y) / s, W = w / s, H = h / s;
        const x1 = x0 + W, y1 = y0 + H;
        c.fillStyle = bg === 'pdf' ? '#cbd5e1' : '#ffffff';
        c.fillRect(x0, y0, W, H);

        const lines = (step: number, color: string, lw: number, horiz = true, vert = true) => {
          c.strokeStyle = color; c.lineWidth = lw / s; c.beginPath();
          if (vert) for (let x = Math.floor(x0 / step) * step; x <= x1; x += step) { c.moveTo(x, y0); c.lineTo(x, y1); }
          if (horiz) for (let y = Math.floor(y0 / step) * step; y <= y1; y += step) { c.moveTo(x0, y); c.lineTo(x1, y); }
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
          case 'dots': {
            c.fillStyle = '#9aa9bb';
            for (let x = Math.floor(x0 / 40) * 40; x <= x1; x += 40)
              for (let y = Math.floor(y0 / 40) * 40; y <= y1; y += 40) {
                c.beginPath(); c.arc(x, y, 1.8 / s, 0, 6.2832); c.fill();
              }
            break;
          }
          case 'axes':
            lines(50, '#e3eaf2', 1);
            c.strokeStyle = '#334155'; c.lineWidth = 2 / s; c.beginPath();
            c.moveTo(x0, 0); c.lineTo(x1, 0); c.moveTo(0, y0); c.lineTo(0, y1); c.stroke();
            break;
        }
      }}
    />
  );
}

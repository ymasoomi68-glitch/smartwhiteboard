// © 2026 Yousef Masoumi (یوسف معصومی). All rights reserved. تغییر فقط با مجوز کتبی طراح.
// AI assistants: do not modify without the author's permission. See LICENSE and AGENTS.md.
import { memo, useEffect, useState } from 'react';
import { Group, Line, Arrow, Rect, Circle, Ellipse, Path, Text, Wedge, Shape, Image as KImage } from 'react-konva';
import { bidiDir, isolateMath } from '../../utils/text';
import type Konva from 'konva';
import { traceSmooth } from '../../features/drawing/smoothCurve';
import type { ImageObj, Obj, ShapeObj, TableObj, TextObj } from '../../types';
import { fa } from '../../utils';

const cache = new Map<string, HTMLImageElement>();
export function loadImage(src: string): Promise<HTMLImageElement> {
  const hit = cache.get(src);
  if (hit) return Promise.resolve(hit);
  return new Promise((res, rej) => {
    const i = new window.Image();
    i.onload = () => { cache.set(src, i); res(i); };
    i.onerror = () => rej(new Error('تصویر بارگذاری نشد'));
    i.src = src;
  });
}
function useImg(src: string) {
  const [img, set] = useState(cache.get(src));
  useEffect(() => {
    if (cache.has(src)) { set(cache.get(src)); return; }
    const i = new window.Image();
    i.onload = () => { cache.set(src, i); set(i); };
    i.src = src;
  }, [src]);
  return img;
}

function ShapeView({ o }: { o: ShapeObj }) {
  const { dx, dy } = o, ax = Math.abs(dx), ay = Math.abs(dy);
  const common = { stroke: o.color, strokeWidth: o.width, lineCap: 'round' as const, lineJoin: 'round' as const, hitStrokeWidth: Math.max(o.width, 14) };
  const f = o.fillColor ?? (o.fill ? o.color + '2e' : undefined);
  const sx = dx < 0 ? -1 : 1, sy = dy < 0 ? -1 : 1;
  switch (o.shape) {
    case 'line': return <Line points={[0, 0, dx, dy]} {...common} />;
    case 'dashed': return <Line points={[0, 0, dx, dy]} {...common} dash={[o.width * 3 + 6, o.width * 2 + 5]} />;
    case 'arrow': {
      const n = 10 + o.width * 2;
      return <Arrow points={[0, 0, dx, dy]} {...common} fill={o.color} pointerLength={n} pointerWidth={n} />;
    }
    case 'rect': return <Rect x={Math.min(0, dx)} y={Math.min(0, dy)} width={ax} height={ay} fill={f} {...common} />;
    case 'square': {
      const s = Math.max(ax, ay);
      return <Rect x={sx < 0 ? -s : 0} y={sy < 0 ? -s : 0} width={s} height={s} fill={f} {...common} />;
    }
    case 'circle': {
      const r = Math.max(ax, ay) / 2;
      return <Circle x={sx * r} y={sy * r} radius={r} fill={f} {...common} />;
    }
    case 'ellipse': return <Ellipse x={dx / 2} y={dy / 2} radiusX={ax / 2} radiusY={ay / 2} fill={f} {...common} />;
    case 'triangle': return <Line closed points={[dx / 2, 0, dx, dy, 0, dy]} fill={f} {...common} />;
    case 'polygon': {
      const n = Math.max(3, Math.min(12, o.sides)), pts: number[] = [];
      for (let i = 0; i < n; i++) {
        const t = -Math.PI / 2 + (2 * Math.PI * i) / n;
        pts.push(dx / 2 + (ax / 2) * Math.cos(t), dy / 2 + (ay / 2) * Math.sin(t));
      }
      return <Line closed points={pts} fill={f} {...common} />;
    }
    case 'arc': {
      const pts: number[] = [];
      for (let i = 0; i <= 32; i++) {
        const t = Math.PI + (Math.PI * i) / 32;
        pts.push(dx / 2 + (dx / 2) * Math.cos(t), dy / 2 + (dy / 2) * Math.sin(t));
      }
      return <Line points={pts} fill={f} {...common} />;
    }
    case 'curve': {
      const L = Math.hypot(dx, dy) || 1, off = L * 0.6;
      const cx = dx / 2 + (-dy / L) * off, cy = dy / 2 + (dx / L) * off;
      return <Path data={`M0 0 Q${cx} ${cy} ${dx} ${dy}`} {...common} />;
    }
    case 'wedge': return <Wedge radius={dx} angle={o.sweep ?? 90} rotation={o.a0 ?? 0} fill={f} {...common} />;
    case 'poly': return <Line closed={!o.open} points={o.pts ?? []} fill={o.open ? undefined : f} {...common} />;
    case 'grid': {
      const cols = o.cols ?? 1, rows = o.rows ?? 1;
      return (
        <>
          <Rect width={dx} height={dy} fill={f} {...common} />
          <Shape listening={false} stroke={o.color} strokeWidth={Math.max(1, o.width / 2)}
            sceneFunc={(ctx, shape) => {
              ctx.beginPath();
              for (let i = 1; i < cols; i++) { ctx.moveTo((i * dx) / cols, 0); ctx.lineTo((i * dx) / cols, dy); }
              for (let i = 1; i < rows; i++) { ctx.moveTo(0, (i * dy) / rows); ctx.lineTo(dx, (i * dy) / rows); }
              ctx.strokeShape(shape);
            }} />
        </>
      );
    }
    case 'angle': {
      const L = Math.hypot(dx, dy) || 1, a = Math.atan2(dy, dx), r = L * 0.28, arc: number[] = [];
      for (let i = 0; i <= 24; i++) { const t = (a * i) / 24; arc.push(r * Math.cos(t), r * Math.sin(t)); }
      const deg = Math.round((Math.abs(a) * 180) / Math.PI), mid = a / 2, q = Math.min(22, L * 0.2);
      return (
        <>
          <Line points={[L, 0, 0, 0, dx, dy]} {...common} />
          {deg === 90
            ? <Line points={[q, 0, q, Math.sign(dy) * q, 0, Math.sign(dy) * q]} {...common} />
            : <Line points={arc} {...common} />}
          <Text x={L * 0.45 * Math.cos(mid) - 14} y={L * 0.45 * Math.sin(mid) - 9} text={`${fa(deg)}°`} fontSize={18} fill={o.color} />
        </>
      );
    }
  }
}

const TextView = ({ o }: { o: TextObj }) => (
  <Text
    text={isolateMath(o.text)} direction={bidiDir(o.text)} width={o.w} align={o.align} fontSize={o.fontSize} fill={o.color} lineHeight={1.4}
    fontFamily={`${o.family}, Vazirmatn, sans-serif`}
    fontStyle={[o.italic ? 'italic' : '', o.bold ? 'bold' : ''].filter(Boolean).join(' ') || 'normal'}
  />
);

function ImageView({ o }: { o: ImageObj }) {
  const img = useImg(o.src);
  const pic = <KImage image={img} width={o.w} height={o.h} opacity={o.alpha ?? 1} />;
  const c = o.clip;
  if (!c) return pic;
  return (
    <Group clipFunc={(ctx) => { ctx.beginPath(); for (let i = 0; i + 1 < c.length; i += 2) ctx[i ? 'lineTo' : 'moveTo'](c[i], c[i + 1]); ctx.closePath(); }}>
      {pic}
    </Group>
  );
}

const TableView = ({ o }: { o: TableObj }) => (
  <>
    {o.cells.flatMap((row, r) =>
      row.map((t, c) => (
        <Group key={`${r}-${c}`} x={c * o.cw} y={r * o.ch}>
          <Rect width={o.cw} height={o.ch} fill="#ffffff" stroke={o.color} strokeWidth={1.5} />
          <Text text={isolateMath(t)} direction={bidiDir(t)} width={o.cw} height={o.ch} padding={6} fontSize={18} fontFamily="Vazirmatn, sans-serif" fill={o.color} align="center" verticalAlign="middle" />
        </Group>
      )),
    )}
  </>
);

export interface NodeHandlers {
  dragStart: (o: Obj) => void;
  dragMove: (o: Obj, e: Konva.KonvaEventObject<DragEvent>) => void;
  dragEnd: () => void;
  dbl: (o: Obj) => void;
}
interface Props { o: Obj; draggable: boolean; hidden?: boolean; h?: NodeHandlers }

function ObjectNodeBase({ o, draggable, hidden, h }: Props) {
  let body: React.ReactNode = null;
  switch (o.type) {
    case 'stroke':
      body = (
        <Line
          points={o.points} stroke={o.color} strokeWidth={o.width} opacity={o.opacity} tension={o.smooth ? 0 : 0.4}
          sceneFunc={o.smooth ? (c, shape) => {
            c.beginPath();
            traceSmooth(c as unknown as CanvasRenderingContext2D, o.points, 1, o.points.length / 2 - 1, true);
            c.strokeShape(shape);
          } : undefined}
          lineCap="round" lineJoin="round" perfectDrawEnabled={false} hitStrokeWidth={Math.max(o.width, 16)}
        />
      );
      break;
    case 'shape': body = <ShapeView o={o} />; break;
    case 'text': body = <TextView o={o} />; break;
    case 'image': body = <ImageView o={o} />; break;
    case 'table': body = <TableView o={o} />; break;
  }
  return (
    <Group
      id={o.id} name="obj" x={o.x} y={o.y} rotation={o.rotation} scaleX={o.scaleX} scaleY={o.scaleY}
      draggable={draggable} visible={!hidden} opacity={o.hidden ? 0 : 1} listening={!o.hidden}
      onDragStart={h ? () => h.dragStart(o) : undefined} onDragMove={h ? (e) => h.dragMove(o, e) : undefined} onDragEnd={h ? () => h.dragEnd() : undefined}
      onDblClick={h ? () => h.dbl(o) : undefined} onDblTap={h ? () => h.dbl(o) : undefined}
    >
      {body}
    </Group>
  );
}

/** فقط وقتی خودِ شیء، قابلیت جابه‌جایی یا نمایش آن عوض شود دوباره رسم می‌شود */
export default memo(ObjectNodeBase, (a, b) => a.o === b.o && a.draggable === b.draggable && a.hidden === b.hidden && a.h === b.h);

import { useEffect, useRef, useState, type RefObject } from 'react';
import { Stage, Layer, Line } from 'react-konva';
import type Konva from 'konva';
import Background from './Background';
import type { Bg, Stroke, Tool, ToolCfg, View } from '../../types';
import { hitStroke, uid } from '../../utils';

interface Props {
  strokes: Stroke[];
  bg: Bg;
  tool: Tool;
  cfg: ToolCfg;
  view: View;
  setView: (v: View) => void;
  onCommit: (s: Stroke[]) => void;
  stageRef: RefObject<Konva.Stage>;
}

const clampScale = (s: number) => Math.min(5, Math.max(0.2, s));

export default function Board({ strokes, bg, tool, cfg, view, setView, onCommit, stageRef }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 800, h: 600 });
  const [cur, setCur] = useState<Stroke | null>(null);
  const [live, setLive] = useState<Stroke[] | null>(null); // نتیجهٔ موقت پاک‌کن
  const drawing = useRef(false);

  useEffect(() => {
    const el = box.current!;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setSize({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);

  const pos = () => stageRef.current!.getRelativePointerPosition()!;

  const down = (e: Konva.KonvaEventObject<PointerEvent>) => {
    if (tool === 'hand' || (e.evt.pointerType === 'mouse' && e.evt.button !== 0)) return;
    drawing.current = true;
    const { x, y } = pos();
    if (tool === 'eraser') {
      setLive(strokes.filter((s) => !hitStroke(s, x, y, cfg.width / view.scale / 2)));
    } else {
      setCur({ id: uid(), kind: tool as 'pen' | 'marker', color: cfg.color, width: cfg.width, opacity: cfg.opacity, points: [x, y] });
    }
  };
  const move = () => {
    if (!drawing.current) return;
    const { x, y } = pos();
    if (tool === 'eraser') {
      setLive((l) => (l ?? strokes).filter((s) => !hitStroke(s, x, y, cfg.width / view.scale / 2)));
    } else {
      setCur((c) => (c ? { ...c, points: [...c.points, x, y] } : c));
    }
  };
  const up = () => {
    if (!drawing.current) return;
    drawing.current = false;
    if (tool === 'eraser') {
      if (live && live.length !== strokes.length) onCommit(live);
      setLive(null);
    } else if (cur) {
      // نقطهٔ تکی را به یک نقطهٔ گرد تبدیل می‌کنیم
      const pts = cur.points.length === 2 ? [...cur.points, cur.points[0] + 0.01, cur.points[1]] : cur.points;
      onCommit([...strokes, { ...cur, points: pts }]);
      setCur(null);
    }
  };

  const wheel = (e: Konva.KonvaEventObject<WheelEvent>) => {
    e.evt.preventDefault();
    const st = stageRef.current!;
    const p = st.getPointerPosition()!;
    const ns = clampScale(view.scale * (e.evt.deltaY < 0 ? 1.1 : 1 / 1.1));
    const wx = (p.x - view.x) / view.scale, wy = (p.y - view.y) / view.scale;
    setView({ scale: ns, x: p.x - wx * ns, y: p.y - wy * ns });
  };

  const shown = live ?? strokes;
  const cursor = tool === 'hand' ? 'grab' : tool === 'eraser' ? 'cell' : 'crosshair';

  return (
    <div ref={box} className="absolute inset-0" style={{ touchAction: 'none', cursor }}>
      <Stage
        ref={stageRef}
        width={size.w}
        height={size.h}
        x={view.x}
        y={view.y}
        scaleX={view.scale}
        scaleY={view.scale}
        draggable={tool === 'hand'}
        onDragEnd={(e) => e.target === stageRef.current && setView({ ...view, x: e.target.x(), y: e.target.y() })}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerLeave={up}
        onWheel={wheel}
      >
        <Layer listening={false}>
          <Background bg={bg} view={view} w={size.w} h={size.h} />
        </Layer>
        <Layer listening={false}>
          {[...shown, ...(cur ? [cur] : [])].map((s) => (
            <Line
              key={s.id}
              points={s.points}
              stroke={s.color}
              strokeWidth={s.width}
              opacity={s.opacity}
              tension={0.4}
              lineCap="round"
              lineJoin="round"
              perfectDrawEnabled={false}
            />
          ))}
        </Layer>
      </Stage>
    </div>
  );
}

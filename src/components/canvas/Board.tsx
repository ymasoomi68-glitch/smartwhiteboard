import { useEffect, useRef, useState, type RefObject } from 'react';
import Konva from 'konva';
import { Stage, Layer, Transformer, Rect } from 'react-konva';
import Background from './Background';
import ObjectNode from './ObjectNode';
import TextEditor from './TextEditor';
import PdfLayer from './PdfLayer';
import type { Bg, Obj, PdfRef, TableObj, TextObj, Tool, ToolCfg, View } from '../../types';
import { baseObj, hitStroke, toLocal } from '../../utils';
import { cursorFor } from '../../utils/cursors';
import { refine } from '../../features/drawing/refine';

interface Props {
  objects: Obj[]; bg: Bg; tool: Tool; cfg: ToolCfg; view: View;
  setView: (v: View) => void; onCommit: (o: Obj[]) => void;
  sel: string[]; setSel: (s: string[]) => void; stageRef: RefObject<Konva.Stage>; pdf?: PdfRef;
}
type Editing = { kind: 'text'; obj: TextObj; isNew?: boolean } | { kind: 'cell'; obj: TableObj; r: number; c: number };

const clampScale = (s: number) => Math.min(5, Math.max(0.2, s));

export default function Board({ objects, bg, tool, cfg, view, setView, onCommit, sel, setSel, stageRef, pdf }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const layerRef = useRef<Konva.Layer>(null);
  const trRef = useRef<Konva.Transformer>(null);
  const [size, setSize] = useState({ w: 800, h: 600 });
  const [cur, setCur] = useState<Obj | null>(null);
  const [live, setLive] = useState<Obj[] | null>(null);
  const [marq, setMarq] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [editing, setEditing] = useState<Editing | null>(null);
  const drawing = useRef(false);
  const start = useRef({ x: 0, y: 0 });
  const dragStart = useRef<{ id: string; x: number; y: number }[]>([]);

  useEffect(() => {
    const el = box.current!;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setSize({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);

  // اتصال Transformer به شیءهای انتخاب‌شدهٔ قفل‌نشده
  useEffect(() => {
    const tr = trRef.current, layer = layerRef.current;
    if (!tr || !layer) return;
    const nodes: Konva.Node[] = [];
    if (tool === 'select')
      for (const id of sel) {
        const o = objects.find((q) => q.id === id), n = layer.findOne('#' + id);
        if (o && !o.locked && n) nodes.push(n);
      }
    tr.nodes(nodes);
    tr.getLayer()?.batchDraw();
  }, [sel, objects, tool]);

  const pos = () => stageRef.current!.getRelativePointerPosition()!;
  const keepRatio = sel.some((id) => { const t = objects.find((o) => o.id === id)?.type; return t === 'image' || t === 'text'; });

  const erase = (list: Obj[], x: number, y: number) => {
    const r = cfg.width / 2 / view.scale;
    return list.filter((o) => {
      if (o.locked) return true;
      if (o.type === 'stroke') { const l = toLocal(o, x, y); return !hitStroke(o, l.x, l.y, r / Math.abs(o.scaleX || 1)); }
      const n = layerRef.current?.findOne('#' + o.id);
      if (!n) return true;
      const b = n.getClientRect({ relativeTo: stageRef.current! });
      return !(x >= b.x - r && x <= b.x + b.width + r && y >= b.y - r && y <= b.y + b.height + r);
    });
  };

  const down = (e: Konva.KonvaEventObject<PointerEvent>) => {
    if (editing || tool === 'hand' || (e.evt.pointerType === 'mouse' && e.evt.button !== 0)) return;
    const { x, y } = pos();
    start.current = { x, y };
    if (e.target.findAncestor('Transformer', true)) return; // کلیک روی دستگیره‌های تغییر اندازه/چرخش
    if (tool === 'text') {
      const tn = e.target.findAncestor('.obj', true), to = tn && objects.find((q) => q.id === tn.id());
      if (to?.type === 'text' && !to.locked) { setEditing({ kind: 'text', obj: to }); return; }
    }
    if (tool === 'select') {
      const n = e.target.findAncestor('.obj', true);
      const add = e.evt.shiftKey || e.evt.ctrlKey || e.evt.metaKey;
      if (n) {
        const o = objects.find((q) => q.id === n.id());
        if (!o) return;
        const ids = o.groupId ? objects.filter((q) => q.groupId === o.groupId).map((q) => q.id) : [o.id];
        if (add) setSel(sel.includes(o.id) ? sel.filter((i) => !ids.includes(i)) : [...new Set([...sel, ...ids])]);
        else if (!sel.includes(o.id)) setSel(ids);
      } else {
        if (!add) setSel([]);
        drawing.current = true;
        setMarq({ x, y, w: 0, h: 0 });
      }
      return;
    }
    drawing.current = true;
    if (tool === 'eraser') setLive(erase(objects, x, y));
    else if (tool === 'pen' || tool === 'marker')
      setCur({ ...baseObj(0, 0), type: 'stroke', kind: tool, color: cfg.color, width: cfg.width, opacity: cfg.opacity, points: [x, y] });
    else if (tool === 'shape')
      setCur({ ...baseObj(x, y), type: 'shape', shape: cfg.shape, dx: 0, dy: 0, color: cfg.color, width: cfg.width, fill: cfg.fill, sides: cfg.sides });
  };

  const move = () => {
    if (!drawing.current) return;
    const { x, y } = pos();
    if (tool === 'select') setMarq({ x: start.current.x, y: start.current.y, w: x - start.current.x, h: y - start.current.y });
    else if (tool === 'eraser') setLive((l) => erase(l ?? objects, x, y));
    else setCur((c) => {
      if (c?.type === 'stroke') return { ...c, points: [...c.points, x, y] };
      if (c?.type === 'shape') return { ...c, dx: x - c.x, dy: y - c.y };
      return c;
    });
  };

  const up = () => {
    if (!drawing.current) return;
    drawing.current = false;
    if (tool === 'select') {
      if (marq && (Math.abs(marq.w) > 3 || Math.abs(marq.h) > 3)) {
        const r = { x: Math.min(marq.x, marq.x + marq.w), y: Math.min(marq.y, marq.y + marq.h), width: Math.abs(marq.w), height: Math.abs(marq.h) };
        const hit = new Set<string>();
        layerRef.current?.find('.obj').forEach((n) => {
          if (Konva.Util.haveIntersection(r, n.getClientRect({ relativeTo: stageRef.current! }))) hit.add(n.id());
        });
        const groups = new Set(objects.filter((o) => hit.has(o.id) && o.groupId).map((o) => o.groupId));
        objects.forEach((o) => { if (o.groupId && groups.has(o.groupId)) hit.add(o.id); });
        setSel([...new Set([...sel, ...hit])]);
      }
      setMarq(null);
    } else if (tool === 'eraser') {
      if (live && live.length !== objects.length) onCommit(live);
      setLive(null);
    } else if (tool === 'text') {
      const { x, y } = start.current;
      setEditing({ kind: 'text', isNew: true, obj: { ...baseObj(x, y), type: 'text', text: '', fontSize: cfg.fontSize, family: cfg.family, bold: cfg.bold, italic: cfg.italic, color: cfg.color } });
    } else if (cur) {
      if (cur.type === 'stroke') {
        const r = cur.points.length > 2 ? refine(cur.points, cur.kind === 'pen' && cfg.straighten) : null;
        if (r && r.type !== 'stroke')
          onCommit([...objects, { ...baseObj(r.x, r.y), type: 'shape', shape: r.type === 'line' ? 'line' : 'ellipse', dx: r.dx, dy: r.dy, color: cur.color, width: cur.width, fill: false, sides: 5 }]);
        else {
          const p = r ? r.points : [...cur.points, cur.points[0] + 0.01, cur.points[1]];
          onCommit([...objects, { ...cur, points: p }]);
        }
      } else if (cur.type === 'shape' && Math.hypot(cur.dx, cur.dy) > 4) onCommit([...objects, cur]);
      setCur(null);
    }
  };

  const wheel = (e: Konva.KonvaEventObject<WheelEvent>) => {
    e.evt.preventDefault();
    const p = stageRef.current!.getPointerPosition()!;
    const ns = clampScale(view.scale * (e.evt.deltaY < 0 ? 1.1 : 1 / 1.1));
    const wx = (p.x - view.x) / view.scale, wy = (p.y - view.y) / view.scale;
    setView({ scale: ns, x: p.x - wx * ns, y: p.y - wy * ns });
  };

  // جابه‌جایی گروهی
  const dstart = (o: Obj) => {
    const ids = sel.includes(o.id) ? sel : [o.id];
    dragStart.current = [];
    for (const id of ids) {
      const q = objects.find((z) => z.id === id), n = layerRef.current?.findOne('#' + id);
      if (q && !q.locked && n) dragStart.current.push({ id, x: n.x(), y: n.y() });
    }
  };
  const dmove = (o: Obj, e: Konva.KonvaEventObject<DragEvent>) => {
    const b = dragStart.current.find((s) => s.id === o.id);
    if (!b) return;
    const dx = e.target.x() - b.x, dy = e.target.y() - b.y;
    for (const s of dragStart.current) if (s.id !== o.id) layerRef.current?.findOne('#' + s.id)?.position({ x: s.x + dx, y: s.y + dy });
  };
  const dend = () => {
    const m = new Map<string, { x: number; y: number }>();
    for (const s of dragStart.current) { const n = layerRef.current?.findOne('#' + s.id); if (n) m.set(s.id, { x: n.x(), y: n.y() }); }
    dragStart.current = [];
    if (m.size) onCommit(objects.map((o) => (m.has(o.id) ? { ...o, ...m.get(o.id)! } : o)));
  };

  const dbl = (o: Obj) => {
    if (tool !== 'select' || o.locked) return;
    if (o.type === 'text') setEditing({ kind: 'text', obj: o });
    else if (o.type === 'table') {
      const n = layerRef.current?.findOne('#' + o.id), sp = stageRef.current?.getPointerPosition();
      if (!n || !sp) return;
      const p = n.getAbsoluteTransform().copy().invert().point(sp);
      const c = Math.min(o.cells[0].length - 1, Math.max(0, Math.floor(p.x / o.cw)));
      const r = Math.min(o.cells.length - 1, Math.max(0, Math.floor(p.y / o.ch)));
      setEditing({ kind: 'cell', obj: o, r, c });
    }
  };

  const finish = (val: string) => {
    const e = editing;
    setEditing(null);
    if (!e) return;
    if (e.kind === 'text') {
      const t = e.obj;
      if (e.isNew) { if (val.trim()) onCommit([...objects, { ...t, text: val }]); }
      else if (!val.trim()) onCommit(objects.filter((o) => o.id !== t.id));
      else if (val !== t.text) onCommit(objects.map((o) => (o.id === t.id ? { ...t, text: val } : o)));
    } else if (val !== e.obj.cells[e.r][e.c]) {
      const cells = e.obj.cells.map((row) => [...row]);
      cells[e.r][e.c] = val;
      onCommit(objects.map((o) => (o.id === e.obj.id ? { ...e.obj, cells } : o)));
    }
  };

  const editor = () => {
    if (!editing) return null;
    const node = layerRef.current?.findOne('#' + editing.obj.id);
    const m = node?.getAbsoluteTransform().getMatrix();
    const s = m ? Math.hypot(m[0], m[1]) : view.scale;
    if (editing.kind === 'text') {
      const o = editing.obj;
      return (
        <TextEditor
          key={o.id} left={m ? m[4] : view.x + o.x * view.scale} top={m ? m[5] : view.y + o.y * view.scale}
          fontSize={o.fontSize * s} family={o.family} bold={o.bold} italic={o.italic} color={o.color}
          value={o.text} onDone={finish}
        />
      );
    }
    const o = editing.obj, p = node!.getAbsoluteTransform().point({ x: editing.c * o.cw, y: editing.r * o.ch });
    return (
      <TextEditor
        key={`${o.id}-${editing.r}-${editing.c}`} left={p.x} top={p.y} width={o.cw * s} height={o.ch * s}
        fontSize={18 * s} family="Vazirmatn" bold={false} italic={false} color={o.color}
        single center value={o.cells[editing.r][editing.c]} onDone={finish}
      />
    );
  };

  const shown = live ?? objects;
  return (
    <div ref={box} className="absolute inset-0" style={{ touchAction: 'none', cursor: cursorFor(tool) }}>
      <Stage
        ref={stageRef} width={size.w} height={size.h} x={view.x} y={view.y} scaleX={view.scale} scaleY={view.scale}
        draggable={tool === 'hand'}
        onDragEnd={(e) => e.target === stageRef.current && setView({ ...view, x: e.target.x(), y: e.target.y() })}
        onPointerDown={down} onPointerMove={move} onPointerUp={up}
        onPointerLeave={() => (tool === 'text' ? (drawing.current = false) : up())}
        onWheel={wheel}
      >
        <Layer listening={false}>
          <Background bg={bg} view={view} w={size.w} h={size.h} />
        </Layer>
        {pdf && <Layer listening={false}><PdfLayer pdf={pdf} scale={view.scale} /></Layer>}
        <Layer ref={layerRef} listening={tool === 'select' || tool === 'text'}>
          {shown.map((o) => (
            <ObjectNode
              key={o.id} o={o} draggable={tool === 'select' && !o.locked}
              hidden={editing?.kind === 'text' && editing.obj.id === o.id}
              onDragStart={() => dstart(o)} onDragMove={(e) => dmove(o, e)} onDragEnd={dend} onDbl={() => dbl(o)}
            />
          ))}
          {cur && <ObjectNode o={cur} draggable={false} />}
        </Layer>
        <Layer>
          {tool === 'select' && (
            <Transformer
              ref={trRef} keepRatio={keepRatio} rotateEnabled anchorSize={12} borderStroke="#0f9d8a" anchorStroke="#0f9d8a"
              boundBoxFunc={(o, n) => (n.width < 8 || n.height < 8 ? o : n)}
              onTransformEnd={() => {
                const m = new Map(trRef.current!.nodes().map((n) => [n.id(), n]));
                onCommit(objects.map((o) => {
                  const n = m.get(o.id);
                  return n ? { ...o, x: n.x(), y: n.y(), rotation: n.rotation(), scaleX: n.scaleX(), scaleY: n.scaleY() } : o;
                }));
              }}
            />
          )}
          {marq && <Rect x={marq.x} y={marq.y} width={marq.w} height={marq.h} stroke="#0f9d8a" strokeWidth={1.5 / view.scale} dash={[6 / view.scale, 4 / view.scale]} fill="rgba(15,157,138,.08)" listening={false} />}
        </Layer>
      </Stage>
      {editor()}
    </div>
  );
}

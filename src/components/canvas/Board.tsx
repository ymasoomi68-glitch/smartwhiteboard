import { useEffect, useRef, useState, type RefObject } from 'react';
import Konva from 'konva';
import { useMemo } from 'react';
import { Stage, Layer, Transformer, Rect } from 'react-konva';
import Background from './Background';
import ObjectNode from './ObjectNode';
import TextEditor from './TextEditor';
import PdfLayer from './PdfLayer';
import type { Bg, Obj, PdfRef, TableObj, TextObj, Tool, ToolCfg, View } from '../../types';
import { baseObj, hitStroke, toLocal } from '../../utils';
import { hitShape } from '../../utils/hit';
import { cutStroke } from '../../utils/cut';
import { cursorFor } from '../../utils/cursors';
import { refine } from '../../features/drawing/refine';

interface Props {
  objects: Obj[]; bg: Bg; tool: Tool; cfg: ToolCfg; straighten: boolean; view: View;
  setView: (v: View) => void; onCommit: (o: Obj[]) => void;
  sel: string[]; setSel: (s: string[]) => void; stageRef: RefObject<Konva.Stage>; pdf?: PdfRef;
}
type Editing = { kind: 'text'; obj: TextObj; isNew?: boolean } | { kind: 'cell'; obj: TableObj; r: number; c: number };

const clampScale = (s: number) => Math.min(5, Math.max(0.2, s));
const LINE_PX = 33; // تبدیل deltaMode=خط به پیکسل
type P2 = { x: number; y: number };

export default function Board({ objects, bg, tool, cfg, straighten, view, setView, onCommit, sel, setSel, stageRef, pdf }: Props) {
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
  const pointers = useRef(new Map<number, P2>());
  const pinch = useRef<{ d: number; c: P2; v: View } | null>(null);
  const penSeen = useRef(0);
  // وضعیت لحظه‌ایِ رسم در ref نگهداری می‌شود تا هنگام رها کردن، هیچ نقطه‌ای به‌خاطر رندر دیرهنگام React گم نشود
  const curRef = useRef<Obj | null>(null), liveRef = useRef<Obj[] | null>(null);
  const marqRef = useRef<{ x: number; y: number; w: number; h: number } | null>(null);
  const liveLayerRef = useRef<Konva.Layer>(null), lineRef = useRef<Konva.Line | null>(null), ptsRef = useRef<number[]>([]);
  const cancelLive = () => {
    lineRef.current?.destroy(); lineRef.current = null; liveLayerRef.current?.batchDraw();
    curRef.current = null; liveRef.current = null; marqRef.current = null; ptsRef.current = [];
  };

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

  const erase = (list: Obj[], x: number, y: number): Obj[] => {
    const r = cfg.width / 2 / view.scale;
    return list.flatMap((o): Obj[] => {
      if (o.locked) return [o];
      if (o.type === 'stroke') {
        const l = toLocal(o, x, y), rr = r / Math.abs(o.scaleX || 1);
        if (!hitStroke(o, l.x, l.y, rr)) return [o];
        return cfg.eraseWhole ? [] : cutStroke(o, l.x, l.y, rr);
      }
      if (o.type === 'shape') { const l = toLocal(o, x, y); return hitShape(o, l.x, l.y, r / Math.abs(o.scaleX || 1)) ? [] : [o]; }
      const n = layerRef.current?.findOne('#' + o.id);
      if (!n) return [o];
      const b = n.getClientRect({ relativeTo: stageRef.current! });
      return x >= b.x - r && x <= b.x + b.width + r && y >= b.y - r && y <= b.y + b.height + r ? [] : [o];
    });
  };

  const rel = (pe: PointerEvent): P2 => { const r = box.current!.getBoundingClientRect(); return { x: pe.clientX - r.left, y: pe.clientY - r.top }; };
  const startPinch = () => {
    const [a, b] = [...pointers.current.values()];
    pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, c: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, v: view };
  };

  const down = (e: Konva.KonvaEventObject<PointerEvent>) => {
    const pe = e.evt;
    if (pe.pointerType === 'pen') penSeen.current = Date.now();
    if (pe.pointerType === 'touch') {
      if (Date.now() - penSeen.current < 1500) return; // کف دست هنگام نوشتن با قلم
      pointers.current.set(pe.pointerId, rel(pe));
      if (pointers.current.size >= 2) { // دو انگشت: بزرگ‌نمایی و جابه‌جایی، نه رسم
        drawing.current = false; cancelLive(); setCur(null); setLive(null); setMarq(null);
        startPinch();
        return;
      }
    }
    if (editing) {
      (document.activeElement as HTMLElement | null)?.blur(); // پایان ویرایش با کلیک بیرون؛ ساخت متن بعدی با همان کلیک
      if (tool !== 'text') return;
    }
    if (tool === 'hand' || (pe.pointerType === 'mouse' && pe.button !== 0)) return;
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
        marqRef.current = { x, y, w: 0, h: 0 }; setMarq(marqRef.current);
      }
      return;
    }
    drawing.current = true;
    if (tool === 'eraser') { liveRef.current = erase(objects, x, y); setLive(liveRef.current); }
    else if (tool === 'pen' || tool === 'marker') {
      curRef.current = { ...baseObj(0, 0), type: 'stroke', kind: tool, color: cfg.color, width: cfg.width, opacity: cfg.opacity, points: [x, y] };
      ptsRef.current = [x, y];
      lineRef.current = new Konva.Line({ points: [x, y, x + 0.01, y], stroke: cfg.color, strokeWidth: cfg.width, opacity: cfg.opacity, tension: 0.4, lineCap: 'round', lineJoin: 'round', perfectDrawEnabled: false, listening: false });
      liveLayerRef.current?.add(lineRef.current); liveLayerRef.current?.batchDraw();
    } else if (tool === 'shape') {
      curRef.current = { ...baseObj(x, y), type: 'shape', shape: cfg.shape, dx: 0, dy: 0, color: cfg.color, width: cfg.width, fill: cfg.fill, sides: cfg.sides };
      setCur(curRef.current);
    }
  };

  /** به‌روزرسانی رسم جاری با آخرین موقعیت اشاره‌گر (بدون رندر دوبارهٔ همهٔ اشیا برای قلم) */
  const track = () => {
    const p = stageRef.current?.getRelativePointerPosition();
    if (!p) return;
    const { x, y } = p;
    if (tool === 'select') { const m = { x: start.current.x, y: start.current.y, w: x - start.current.x, h: y - start.current.y }; marqRef.current = m; setMarq(m); }
    else if (tool === 'eraser') { liveRef.current = erase(liveRef.current ?? objects, x, y); setLive(liveRef.current); }
    else if (tool === 'pen' || tool === 'marker') {
      const pts = ptsRef.current;
      if (pts.length && (pts[pts.length - 2] !== x || pts[pts.length - 1] !== y)) { pts.push(x, y); lineRef.current?.points(pts.slice()); liveLayerRef.current?.batchDraw(); }
    } else if (tool === 'shape' && curRef.current?.type === 'shape') {
      const c = { ...curRef.current, dx: x - curRef.current.x, dy: y - curRef.current.y };
      curRef.current = c; setCur(c);
    }
  };

  const move = (e: Konva.KonvaEventObject<PointerEvent>) => {
    const pe = e.evt;
    if (pe.pointerType === 'touch' && pointers.current.has(pe.pointerId)) {
      pointers.current.set(pe.pointerId, rel(pe));
      if (pinch.current && pointers.current.size >= 2) {
        const [a, b] = [...pointers.current.values()], p0 = pinch.current;
        const ns = clampScale(p0.v.scale * (Math.hypot(a.x - b.x, a.y - b.y) / p0.d));
        const wx = (p0.c.x - p0.v.x) / p0.v.scale, wy = (p0.c.y - p0.v.y) / p0.v.scale;
        const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
        setView(clampView({ scale: ns, x: cx - wx * ns, y: cy - wy * ns }));
        return;
      }
    }
    if (!drawing.current) return;
    track();
  };

  const up = (e?: Konva.KonvaEventObject<PointerEvent>) => {
    if (e?.evt.pointerType === 'touch') {
      pointers.current.delete(e.evt.pointerId);
      if (pointers.current.size < 2) pinch.current = null;
    }
    if (!drawing.current) return;
    drawing.current = false;
    if (tool !== 'text') track(); // آخرین موقعیت اشاره‌گر هم ثبت شود
    if (tool === 'select') {
      const marq = marqRef.current;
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
      marqRef.current = null; setMarq(null);
    } else if (tool === 'eraser') {
      const lv = liveRef.current;
      if (lv && (lv.length !== objects.length || lv.some((o, i) => o !== objects[i]))) onCommit(lv);
      liveRef.current = null; setLive(null);
    } else if (tool === 'text') {
      const { x, y } = start.current;
      setEditing({ kind: 'text', isNew: true, obj: { ...baseObj(x, y), type: 'text', text: '', fontSize: cfg.fontSize, family: cfg.family, bold: cfg.bold, italic: cfg.italic, color: cfg.color } });
    } else if (tool === 'pen' || tool === 'marker') {
      const c = curRef.current, pts = ptsRef.current;
      lineRef.current?.destroy(); lineRef.current = null; liveLayerRef.current?.batchDraw();
      curRef.current = null; ptsRef.current = [];
      if (c?.type !== 'stroke' || pts.length < 2) return;
      const r = pts.length > 2 ? refine(pts, c.kind === 'pen' && straighten) : null;
      if (r && r.type !== 'stroke')
        onCommit([...objects, { ...baseObj(r.x, r.y), type: 'shape', shape: r.type === 'line' ? 'line' : 'ellipse', dx: r.dx, dy: r.dy, color: c.color, width: c.width, fill: false, sides: 5 }]);
      else onCommit([...objects, { ...c, points: r ? r.points : [pts[0], pts[1], pts[0] + 0.01, pts[1]] }]);
    } else if (tool === 'shape') {
      const c = curRef.current;
      if (c?.type === 'shape' && Math.hypot(c.dx, c.dy) > 4) onCommit([...objects, c]);
      curRef.current = null; setCur(null);
    }
  };

  /** صفحهٔ PDF را طوری محدود می‌کند که هرگز کاملاً از دید خارج نشود */
  const clampView = (v: View): View => {
    if (!pdf) return v;
    const m = 80, w = pdf.w * v.scale, h = pdf.h * v.scale;
    return { scale: v.scale, x: Math.min(size.w - m, Math.max(m - w, v.x)), y: Math.min(size.h - m, Math.max(m - h, v.y)) };
  };
  // مثل PDF‌خوان‌ها: چرخ = جابه‌جایی (Shift = افقی)، Ctrl + چرخ (یا pinch ترک‌پد) = بزرگ‌نمایی
  const wheel = (e: Konva.KonvaEventObject<WheelEvent>) => {
    const ev = e.evt;
    ev.preventDefault();
    const k = ev.deltaMode === 1 ? LINE_PX : 1;
    if (ev.ctrlKey || ev.metaKey) {
      const p = stageRef.current!.getPointerPosition()!;
      const ns = clampScale(view.scale * Math.exp(-ev.deltaY * k * 0.0012));
      const wx = (p.x - view.x) / view.scale, wy = (p.y - view.y) / view.scale;
      setView(clampView({ scale: ns, x: p.x - wx * ns, y: p.y - wy * ns }));
      return;
    }
    const dx = ev.shiftKey && ev.deltaX === 0 ? ev.deltaY : ev.deltaX, dy = ev.shiftKey && ev.deltaX === 0 ? 0 : ev.deltaY;
    setView(clampView({ ...view, x: view.x - dx * k, y: view.y - dy * k }));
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

  // کنترل‌کننده‌های پایدار تا ObjectNode با هر رندر Board دوباره رسم نشود
  const hRef = useRef({ dstart, dmove, dend, dbl });
  hRef.current = { dstart, dmove, dend, dbl };
  const H = useMemo(() => ({
    dragStart: (o: Obj) => hRef.current.dstart(o), dragMove: (o: Obj, e: Konva.KonvaEventObject<DragEvent>) => hRef.current.dmove(o, e),
    dragEnd: () => hRef.current.dend(), dbl: (o: Obj) => hRef.current.dbl(o),
  }), []);
  const shown = live ?? objects;
  return (
    <div ref={box} className="absolute inset-0" style={{ touchAction: 'none', cursor: cursorFor(tool) }}>
      <Stage
        ref={stageRef} width={size.w} height={size.h} x={view.x} y={view.y} scaleX={view.scale} scaleY={view.scale}
        draggable={tool === 'hand'}
        onDragEnd={(e) => e.target === stageRef.current && setView({ ...view, x: e.target.x(), y: e.target.y() })}
        onPointerDown={down} onPointerMove={move} onPointerUp={up}
        onPointerLeave={(e) => (tool === 'text' ? ((drawing.current = false), up(e)) : up(e))}
        onWheel={wheel}
      >
        <Layer listening={false}>
          <Background bg={bg} view={view} w={size.w} h={size.h} />
        </Layer>
        {pdf && <Layer listening={false}><PdfLayer pdf={pdf} scale={view.scale} /></Layer>}
        <Layer ref={layerRef} listening={tool === 'select' || tool === 'text'}>
          {shown.map((o) => (
            <ObjectNode key={o.id} o={o} draggable={tool === 'select' && !o.locked} hidden={editing?.kind === 'text' && editing.obj.id === o.id} h={H} />
          ))}
          {cur && <ObjectNode o={cur} draggable={false} />}
        </Layer>
        <Layer ref={liveLayerRef} listening={false} />
        <Layer name="ui">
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

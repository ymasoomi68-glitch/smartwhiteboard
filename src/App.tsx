import { useCallback, useEffect, useRef, useState } from 'react';
import type Konva from 'konva';
import Board from './components/canvas/Board';
import Toolbar from './components/toolbar/Toolbar';
import TopBar from './components/toolbar/TopBar';
import PageBar from './components/toolbar/PageBar';
import { kvGet, kvSet } from './services/storage/db';
import type { Bg, Doc, Stroke, Tool, ToolCfg, View } from './types';
import { newDoc, newPage, uid } from './utils';

type Hist = { past: Stroke[][]; future: Stroke[][] };
const DEFAULT_CFG: Record<Tool, ToolCfg> = {
  pen: { color: '#111827', width: 4, opacity: 1 },
  marker: { color: '#f59e0b', width: 22, opacity: 0.4 },
  eraser: { color: '#000', width: 30, opacity: 1 },
  hand: { color: '#000', width: 1, opacity: 1 },
};

export default function App() {
  const [doc, setDoc] = useState<Doc | null>(null);
  const [tool, setTool] = useState<Tool>('pen');
  const [cfgs, setCfgs] = useState(DEFAULT_CFG);
  const [views, setViews] = useState<Record<string, View>>({});
  const [status, setStatus] = useState<'saved' | 'saving' | 'error'>('saved');
  const hist = useRef<Record<string, Hist>>({});
  const [, tick] = useState(0);
  const stageRef = useRef<Konva.Stage>(null);

  // بارگذاری آخرین وضعیت
  useEffect(() => {
    kvGet<Doc>('doc')
      .then((d) => setDoc(d && d.pages?.length ? d : newDoc()))
      .catch(() => { setDoc(newDoc()); setStatus('error'); });
  }, []);

  // ذخیرهٔ خودکار
  const first = useRef(true);
  useEffect(() => {
    if (!doc) return;
    if (first.current) { first.current = false; return; }
    setStatus('saving');
    const t = setTimeout(() => kvSet('doc', doc).then(() => setStatus('saved')).catch(() => setStatus('error')), 500);
    return () => clearTimeout(t);
  }, [doc]);

  const page = doc?.pages[doc.current];
  const h = page ? (hist.current[page.id] ??= { past: [], future: [] }) : null;

  const updatePage = useCallback((fn: (p: Doc['pages'][number]) => Doc['pages'][number]) => {
    setDoc((d) => d && { ...d, pages: d.pages.map((p, i) => (i === d.current ? fn(p) : p)) });
  }, []);

  const commit = (strokes: Stroke[]) => {
    if (!page || !h) return;
    h.past.push(page.strokes); h.future = []; hist.current[page.id] = h;
    updatePage((p) => ({ ...p, strokes }));
  };
  const undo = useCallback(() => {
    if (!page || !h || !h.past.length) return;
    h.future.push(page.strokes);
    const prev = h.past.pop()!;
    updatePage((p) => ({ ...p, strokes: prev })); tick((n) => n + 1);
  }, [page, h, updatePage]);
  const redo = useCallback(() => {
    if (!page || !h || !h.future.length) return;
    h.past.push(page.strokes);
    const next = h.future.pop()!;
    updatePage((p) => ({ ...p, strokes: next })); tick((n) => n + 1);
  }, [page, h, updatePage]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === 'INPUT' && (e.target as HTMLInputElement).type === 'text') return;
      if (!(e.ctrlKey || e.metaKey)) return;
      const k = e.key.toLowerCase();
      if (k === 'z' && !e.shiftKey) { e.preventDefault(); undo(); }
      else if (k === 'y' || (k === 'z' && e.shiftKey)) { e.preventDefault(); redo(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo, redo]);

  if (!doc || !page || !h) return <div className="flex h-full items-center justify-center">در حال بارگذاری…</div>;

  const view = views[page.id] ?? { x: 0, y: 0, scale: 1 };
  const setView = (v: View) => setViews((s) => ({ ...s, [page.id]: v }));
  const go = (i: number) => setDoc({ ...doc, current: i });

  const zoomBy = (f: number) => {
    const el = stageRef.current;
    const cx = (el?.width() ?? 0) / 2, cy = (el?.height() ?? 0) / 2;
    const ns = Math.min(5, Math.max(0.2, view.scale * f));
    const wx = (cx - view.x) / view.scale, wy = (cy - view.y) / view.scale;
    setView({ scale: ns, x: cx - wx * ns, y: cy - wy * ns });
  };

  const exportPng = () => {
    const url = stageRef.current?.toDataURL({ pixelRatio: 2 });
    if (!url) return;
    const a = document.createElement('a');
    a.href = url; a.download = `${doc.name}-${page.name}.png`; a.click();
  };

  return (
    <div className="flex h-full flex-col bg-slate-200">
      <TopBar
        name={doc.name} setName={(name) => setDoc({ ...doc, name })} status={status}
        canUndo={h.past.length > 0} canRedo={h.future.length > 0} undo={undo} redo={redo}
        clear={() => page.strokes.length && confirm('همهٔ نوشته‌های این صفحه پاک شود؟') && commit([])}
        exportPng={exportPng}
      />
      <div className="flex min-h-0 flex-1">
        <Toolbar tool={tool} setTool={setTool} cfg={cfgs[tool]} setCfg={(c) => setCfgs((s) => ({ ...s, [tool]: { ...s[tool], ...c } }))} />
        <main className="relative min-w-0 flex-1 overflow-hidden">
          <Board
            key={page.id} strokes={page.strokes} bg={page.bg} tool={tool} cfg={cfgs[tool]}
            view={view} setView={setView} onCommit={commit} stageRef={stageRef}
          />
        </main>
      </div>
      <PageBar
        pages={doc.pages} current={doc.current} go={go}
        add={() => setDoc({ ...doc, pages: [...doc.pages, newPage(`صفحه ${doc.pages.length + 1}`, page.bg)], current: doc.pages.length })}
        dup={() => {
          const copy = { ...page, id: uid(), name: `${page.name} (کپی)`, strokes: page.strokes.map((s) => ({ ...s, id: uid() })) };
          const pages = [...doc.pages]; pages.splice(doc.current + 1, 0, copy);
          setDoc({ ...doc, pages, current: doc.current + 1 });
        }}
        del={() => {
          if (doc.pages.length === 1 || !confirm(`صفحهٔ «${page.name}» حذف شود؟`)) return;
          delete hist.current[page.id];
          setDoc({ ...doc, pages: doc.pages.filter((_, i) => i !== doc.current), current: Math.max(0, doc.current - 1) });
        }}
        rename={() => {
          const n = prompt('نام صفحه:', page.name)?.trim();
          if (n) updatePage((p) => ({ ...p, name: n }));
        }}
        setBg={(bg: Bg) => updatePage((p) => ({ ...p, bg }))}
        zoom={view.scale} zoomBy={zoomBy} resetZoom={() => setView({ x: 0, y: 0, scale: 1 })}
      />
    </div>
  );
}

import { useCallback, useEffect, useRef, useState } from 'react';
import type Konva from 'konva';
import Board from './components/canvas/Board';
import Toolbar from './components/toolbar/Toolbar';
import TopBar from './components/toolbar/TopBar';
import PageBar from './components/toolbar/PageBar';
import SelectionBar from './components/toolbar/SelectionBar';
import OptionsBar from './components/toolbar/OptionsBar';
import MathLab from './components/math-tools/MathLab';
import PdfPanel from './components/pdf-viewer/PdfPanel';
import RecordingPanel from './components/recording/RecordingPanel';
import RecorderBar from './components/recording/RecorderBar';
import SettingsPanel from './components/settings/SettingsPanel';
import PwaBanner from './components/settings/PwaBanner';
import { useRecorder } from './hooks/useRecorder';
import { saveRecording } from './services/recording/videoStore';
import { fmtDate } from './utils/format';
import { deletePdf, importPdf } from './services/pdf/pdfStore';
import { dashed, type Gen } from './features/math-kit';
import { kvGet, kvSet } from './services/storage/db';
import { createProject, deleteProject, listProjects, loadInitial, loadProject, renameProject, saveProject, setCurrentProject } from './services/storage/projects';
import { requestPersist, wipeAll } from './services/storage/usage';
import type { Bg, Book, Doc, Obj, Page, Tool, ToolCfg, View } from './types';
import { baseObj, fa, newDoc, newPage, uid } from './utils';
import { loadImageFile } from './utils/image';
import { safeName } from './utils';

const HIST_MAX = 100;
type Hist = { past: Obj[][]; future: Obj[][] };
const TXT = { fontSize: 28, family: 'Vazirmatn', bold: false, italic: false, fill: false, shape: 'rect' as const, sides: 5, eraseWhole: false };
const STRAIGHTEN_KEY = 'smartwb.straighten';
const DEFAULT_CFG: Record<Tool, ToolCfg> = {
  select: { color: '#111827', width: 1, opacity: 1, ...TXT },
  pen: { color: '#111827', width: 4, opacity: 1, ...TXT },
  marker: { color: '#f59e0b', width: 22, opacity: 0.4, ...TXT },
  eraser: { color: '#000', width: 30, opacity: 1, ...TXT },
  text: { color: '#111827', width: 1, opacity: 1, ...TXT },
  shape: { color: '#2563eb', width: 3, opacity: 1, ...TXT },
  hand: { color: '#000', width: 1, opacity: 1, ...TXT },
};

export default function App() {
  const [doc, setDoc] = useState<Doc | null>(null);
  const [tool, setTool] = useState<Tool>('pen');
  const [cfgs, setCfgs] = useState(DEFAULT_CFG);
  const [views, setViews] = useState<Record<string, View>>({});
  const [sel, setSel] = useState<string[]>([]);
  // اصلاح خودکار خط: پیش‌فرض خاموش و ماندگار (روی همین دستگاه به یاد سپرده می‌شود)
  const [straighten, setStraightenState] = useState<boolean>(() => { try { return localStorage.getItem(STRAIGHTEN_KEY) === '1'; } catch { return false; } });
  const setStraighten = (v: boolean) => { setStraightenState(v); try { localStorage.setItem(STRAIGHTEN_KEY, v ? '1' : '0'); } catch { /* ignore */ } };
  const [panel, setPanel] = useState<'math' | 'pdf' | 'rec' | 'settings' | null>(null);
  const [projVer, setProjVer] = useState(0), [errorText, setErrorText] = useState('');
  const projectIdRef = useRef<string | null>(null), [projectId, setProjectId] = useState<string | null>(null);
  const [full, setFull] = useState(false);
  const mainRef = useRef<HTMLElement>(null);
  const [status, setStatus] = useState<'saved' | 'saving' | 'error'>('saved');
  const hist = useRef<Record<string, Hist>>({});
  const clip = useRef<Obj[]>([]);
  const act = useRef<Record<string, () => void>>({});
  const fileRef = useRef<HTMLInputElement>(null);
  const [, tick] = useState(0);
  const stageRef = useRef<Konva.Stage>(null);
  const [recVersion, setRecVersion] = useState(0), [recFocus, setRecFocus] = useState<string | null>(null);
  const bgRef = useRef('#ffffff');
  const recorder = useRecorder(
    () => stageRef.current, () => bgRef.current,
    async (r) => {
      const id = uid();
      try {
        await saveRecording(r.blob, { id, name: `ضبط تدریس ${fmtDate(Date.now())}`, mime: r.mime.split(';')[0], size: r.blob.size, duration: r.duration, createdAt: Date.now(), w: r.w, h: r.h });
        setRecFocus(id); setRecVersion((v) => v + 1); setPanel('rec');
      } catch (e) {
        alert(`ذخیرهٔ ویدئو انجام نشد: ${(e as Error).message || 'فضای مرورگر پر است'}. ویدئو در حافظه است؛ الان آن را دانلود می‌کنم.`);
        const a = document.createElement('a'); a.href = URL.createObjectURL(r.blob); a.download = `teaching.${r.mime.includes('mp4') ? 'mp4' : 'webm'}`; a.click();
      }
    },
  );
  useEffect(() => { if (recorder.state.status === 'countdown') setPanel(null); }, [recorder.state.status]);

  useEffect(() => {
    loadInitial()
      .then((r) => { projectIdRef.current = r.id; setProjectId(r.id); setDoc(r.doc); })
      .catch(() => { setDoc(newDoc()); setStatus('error'); setErrorText('ذخیره‌سازی مرورگر در دسترس نیست'); });
  }, []);
  // تنظیمات ابزارها (رنگ، ضخامت، …) ماندگار می‌شود
  useEffect(() => {
    kvGet<Record<string, Partial<ToolCfg>>>('tool-cfgs').then((c) => {
      if (c) setCfgs((s) => Object.fromEntries((Object.keys(s) as Tool[]).map((k) => [k, { ...s[k], ...(c[k] ?? {}) }])) as Record<Tool, ToolCfg>);
    }).catch(() => undefined);
  }, []);
  useEffect(() => { const t = setTimeout(() => kvSet('tool-cfgs', cfgs).catch(() => undefined), 800); return () => clearTimeout(t); }, [cfgs]);
  // درخواست ذخیرهٔ پایدار پس از اولین تعامل کاربر
  useEffect(() => {
    const f = () => { requestPersist(); window.removeEventListener('pointerdown', f); };
    window.addEventListener('pointerdown', f);
    return () => window.removeEventListener('pointerdown', f);
  }, []);

  const first = useRef(true);
  const docRef = useRef<Doc | null>(null), dirty = useRef(false);
  const flush = async () => {
    if (!dirty.current || !docRef.current || !projectIdRef.current) return;
    dirty.current = false;
    try { await saveProject(projectIdRef.current, docRef.current); setErrorText(''); setStatus(dirty.current ? 'saving' : 'saved'); }
    catch (e) {
      dirty.current = true;
      setErrorText((e as { name?: string }).name === 'QuotaExceededError' ? 'حافظهٔ مرورگر پر است؛ ویدئوها یا کتاب‌های قدیمی را حذف کنید' : 'خطا در ذخیره‌سازی');
      setStatus('error');
    }
  };
  /** بارگذاری یک پروژه در برنامه؛ ذخیرهٔ بی‌دلیل را رد می‌کند */
  const adopt = (id: string, d: Doc) => {
    projectIdRef.current = id; setProjectId(id);
    first.current = true; docRef.current = d; dirty.current = false;
    hist.current = {}; setViews({}); setSel([]); setDoc(d); setStatus('saved');
  };
  const switchProject = async (id: string) => {
    if (id === projectIdRef.current) return;
    await flush();
    const d = await loadProject(id);
    if (!d) { alert('پروژه پیدا نشد.'); return; }
    await setCurrentProject(id); adopt(id, d); setProjVer((v) => v + 1);
  };
  const newProject = async () => { await flush(); const c = await createProject('پروژهٔ جدید'); await setCurrentProject(c.id); adopt(c.id, c.doc); setProjVer((v) => v + 1); };
  const renameProj = async (id: string, name: string) => {
    if (id === projectIdRef.current) setDoc((d) => d && { ...d, name }); else await renameProject(id, name);
    setProjVer((v) => v + 1);
  };
  const deleteProj = async (id: string) => {
    if (id === projectIdRef.current) {
      await flush();
      let next = (await listProjects()).find((m) => m.id !== id), nd = next ? await loadProject(next.id) : null, nid = next?.id ?? '';
      if (!nd) { const c = await createProject('تخته بدون نام'); nid = c.id; nd = c.doc; }
      await deleteProject(id); await setCurrentProject(nid); adopt(nid, nd);
    } else await deleteProject(id);
    setProjVer((v) => v + 1);
  };
  const restored = async (cid: string | null) => {
    if (cid) { const d = await loadProject(cid); if (d) { await setCurrentProject(cid); adopt(cid, d); } }
    setProjVer((v) => v + 1);
  };
  const wipe = async () => { dirty.current = false; docRef.current = null; await wipeAll(); location.reload(); };
  useEffect(() => {
    if (!doc) return;
    if (first.current) { first.current = false; return; }
    setStatus('saving');
    docRef.current = doc; dirty.current = true;
    const t = setTimeout(flush, 500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc]);
  // ذخیرهٔ فوری هنگام بستن یا پنهان‌شدن تب، تا آخرین تغییر از دست نرود
  useEffect(() => {
    const f = () => { if (document.visibilityState === 'hidden') flush(); };
    document.addEventListener('visibilitychange', f);
    window.addEventListener('pagehide', flush);
    return () => { document.removeEventListener('visibilitychange', f); window.removeEventListener('pagehide', flush); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pageIdx = doc?.current;
  useEffect(() => setSel([]), [pageIdx]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && ['text', 'number'].includes((t as HTMLInputElement).type))) return;
      // با e.code کار می‌کند تا میان‌برها با صفحه‌کلید فارسی هم درست باشند
      const mod = e.ctrlKey || e.metaKey, k = e.code.startsWith('Key') ? e.code.slice(3).toLowerCase() : e.key.toLowerCase();
      const run = (n: string) => { e.preventDefault(); act.current[n]?.(); };
      if (mod && k === 'z') run(e.shiftKey ? 'redo' : 'undo');
      else if (mod && k === 'y') run('redo');
      else if (mod && k === 'c') run('copy');
      else if (mod && k === 'x') run('cut');
      else if (mod && k === 'v') run('paste');
      else if (mod && k === 'a') run('all');
      else if (e.key === 'Delete' || e.key === 'Backspace') run('del');
      else if (e.key === 'Escape') run('none');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const f = () => setFull(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', f);
    return () => document.removeEventListener('fullscreenchange', f);
  }, []);

  const page: Page | undefined = doc?.pages[doc.current];
  bgRef.current = page?.pdf ? '#cbd5e1' : '#ffffff';
  const fitFor = (p: Page) => {
    const W = mainRef.current?.clientWidth ?? 800, H = mainRef.current?.clientHeight ?? 600;
    const s = Math.min((W - 40) / p.pdf!.w, (H - 40) / p.pdf!.h);
    return { scale: s, x: (W - p.pdf!.w * s) / 2, y: (H - p.pdf!.h * s) / 2 };
  };
  // صفحهٔ PDF در اولین نمایش، متناسب با اندازهٔ پنجره جا می‌گیرد
  useEffect(() => {
    if (page?.pdf && !views[page.id]) setViews((s) => ({ ...s, [page.id]: fitFor(page) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page?.id]);
  const h = page ? (hist.current[page.id] ??= { past: [], future: [] }) : null;

  const updatePage = useCallback((fn: (p: Page) => Page) => {
    setDoc((d) => d && { ...d, pages: d.pages.map((p, i) => (i === d.current ? fn(p) : p)) });
  }, []);

  if (!doc || !page || !h) return <div className="flex h-full items-center justify-center">در حال بارگذاری…</div>;

  const objs = page.objects;
  const commit = (next: Obj[]) => {
    h.past.push(objs); h.future = [];
    if (h.past.length > HIST_MAX) h.past.shift();
    updatePage((p) => ({ ...p, objects: next }));
  };
  const selObjs = objs.filter((o) => sel.includes(o.id));
  const patchSel = (fn: (o: Obj) => Obj) => selObjs.length && commit(objs.map((o) => (sel.includes(o.id) ? fn(o) : o)));

  const view = views[page.id] ?? { x: 0, y: 0, scale: 1 };
  const setView = (v: View) => setViews((s) => ({ ...s, [page.id]: v }));
  const center = () => {
    const st = stageRef.current;
    return { x: ((st?.width() ?? 600) / 2 - view.x) / view.scale, y: ((st?.height() ?? 400) / 2 - view.y) / view.scale };
  };
  const insert = (o: Obj) => { commit([...objs, o]); setSel([o.id]); setTool('select'); };

  const copy = () => { if (selObjs.length) clip.current = selObjs.map((o) => ({ ...o })); };
  const paste = () => {
    if (!clip.current.length) return;
    const gmap = new Map<string, string>();
    const clones = clip.current.map((o) => {
      if (o.groupId && !gmap.has(o.groupId)) gmap.set(o.groupId, uid());
      return { ...o, id: uid(), x: o.x + 24, y: o.y + 24, locked: false, groupId: o.groupId && gmap.get(o.groupId) } as Obj;
    });
    clip.current = clones.map((o) => ({ ...o }));
    commit([...objs, ...clones]); setSel(clones.map((o) => o.id)); setTool('select');
  };
  const del = () => { if (selObjs.some((o) => !o.locked)) { commit(objs.filter((o) => !sel.includes(o.id) || o.locked)); setSel([]); } };
  const order = (m: 'front' | 'forward' | 'backward' | 'back') => {
    const isS = (o: Obj) => sel.includes(o.id);
    let a = [...objs];
    if (m === 'front') a = [...objs.filter((o) => !isS(o)), ...objs.filter(isS)];
    else if (m === 'back') a = [...objs.filter(isS), ...objs.filter((o) => !isS(o))];
    else if (m === 'forward') { for (let i = a.length - 2; i >= 0; i--) if (isS(a[i]) && !isS(a[i + 1])) [a[i], a[i + 1]] = [a[i + 1], a[i]]; }
    else for (let i = 1; i < a.length; i++) if (isS(a[i]) && !isS(a[i - 1])) [a[i], a[i - 1]] = [a[i - 1], a[i]];
    commit(a);
  };
  const undo = () => { const prev = h.past.pop(); if (!prev) return; h.future.push(objs); if (h.future.length > HIST_MAX) h.future.shift(); updatePage((p) => ({ ...p, objects: prev })); tick((n) => n + 1); };
  const redo = () => { const next = h.future.pop(); if (!next) return; h.past.push(objs); updatePage((p) => ({ ...p, objects: next })); tick((n) => n + 1); };
  const clear = () => objs.length && confirm('همهٔ محتوای این صفحه پاک شود؟') && (commit([]), setSel([]));

  act.current = {
    undo, redo, copy, paste, del, clear,
    cut: () => { copy(); del(); },
    all: () => { setTool('select'); setSel(objs.map((o) => o.id)); },
    none: () => setSel([]),
  };

  const insertGen = (g: Gen) => {
    const c = center(), gid = uid();
    const made = g.objs.map((o) => ({ ...o, id: uid(), x: o.x + c.x - g.w / 2, y: o.y + c.y - g.h / 2, groupId: gid }) as Obj);
    commit([...objs, ...made]); setSel(made.map((o) => o.id)); setTool('select');
  };
  const bounds = () => {
    const st = stageRef.current;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const o of selObjs) {
      const n = st?.findOne('#' + o.id);
      if (!n) continue;
      const r = n.getClientRect({ relativeTo: st! });
      x0 = Math.min(x0, r.x); y0 = Math.min(y0, r.y); x1 = Math.max(x1, r.x + r.width); y1 = Math.max(y1, r.y + r.height);
    }
    return Number.isFinite(x0) ? { x0, y0, x1, y1 } : null;
  };
  /** کپی آینه‌ای نسبت به لبهٔ راست (افقی) یا لبهٔ پایین (عمودی) انتخاب، همراه با محور تقارن */
  const mirror = (m: 'h' | 'v') => {
    const b = bounds();
    if (!b) return;
    const gid = uid(), flip = new Map<string, string>();
    const made = selObjs.map((o) => {
      if (o.groupId && !flip.has(o.groupId)) flip.set(o.groupId, uid());
      const base = { ...o, id: uid(), locked: false, groupId: o.groupId ? flip.get(o.groupId) : gid, rotation: -o.rotation };
      return (m === 'h' ? { ...base, x: 2 * b.x1 - o.x, scaleX: -o.scaleX } : { ...base, y: 2 * b.y1 - o.y, scaleY: -o.scaleY }) as Obj;
    });
    const axis = m === 'h' ? dashed(b.x1, b.y0 - 20, b.x1, b.y1 + 20, { color: '#9333ea', width: 2 }) : dashed(b.x0 - 20, b.y1, b.x1 + 20, b.y1, { color: '#9333ea', width: 2 });
    commit([...objs, axis as Obj, ...made]); setSel(made.map((o) => o.id));
  };
  const rot90 = () => {
    const b = bounds();
    if (!b) return;
    const px = (b.x0 + b.x1) / 2, py = (b.y0 + b.y1) / 2, shift = b.x1 - b.x0 + 40, gm = new Map<string, string>();
    const made = selObjs.map((o) => {
      if (o.groupId && !gm.has(o.groupId)) gm.set(o.groupId, uid());
      return { ...o, id: uid(), locked: false, groupId: o.groupId && gm.get(o.groupId), x: px - (o.y - py) + shift, y: py + (o.x - px), rotation: o.rotation + 90 } as Obj;
    });
    commit([...objs, ...made]); setSel(made.map((o) => o.id));
  };

  const pickImage = async (f?: File) => {
    if (!f) return;
    try {
      const { src, w, h: ih } = await loadImageFile(f);
      const k = Math.min(1, 480 / w), c = center();
      insert({ ...baseObj(c.x - (w * k) / 2, c.y - (ih * k) / 2), type: 'image', src, w, h: ih, scaleX: k, scaleY: k });
    } catch (e) { alert((e as Error).message); }
  };
  const addTable = () => {
    const m = prompt('تعداد سطر × ستون (مثلاً 3x4):', '3x4')?.match(/(\d+)\D+(\d+)/);
    if (!m) return;
    const r = Math.min(20, Math.max(1, +m[1])), c = Math.min(12, Math.max(1, +m[2]));
    const p = center();
    insert({ ...baseObj(p.x - (c * 120) / 2, p.y - (r * 48) / 2), type: 'table', cells: Array.from({ length: r }, () => Array(c).fill('')), cw: 120, ch: 48, color: '#334155' });
  };

  const addBook = async (file: File, progress: (m: string) => void) => {
    const r = await importPdf(file, (n, t) => progress(`در حال آماده‌سازی… ${fa(n)} از ${fa(t)}`));
    const np = r.sizes.map(([w, hh], i): Page => ({ id: uid(), name: `${r.name} – ${fa(i + 1)}`, bg: 'pdf', objects: [], pdf: { id: r.id, n: i + 1, w, h: hh } }));
    setDoc((d) => d && { ...d, pages: [...d.pages, ...np], current: d.pages.length, books: [...(d.books ?? []), { id: r.id, name: r.name, pages: np.length }] });
    return `کتاب «${r.name}» اضافه شد (${fa(np.length)} صفحه).`;
  };
  const removeBook = (b: Book) => {
    deletePdf(b.id);
    const gone = new Set(doc.pages.filter((p) => p.pdf?.id === b.id).map((p) => p.id));
    gone.forEach((id) => delete hist.current[id]);
    setViews((v) => Object.fromEntries(Object.entries(v).filter(([id]) => !gone.has(id))));
    setDoc((d) => {
      if (!d) return d;
      const curId = d.pages[d.current]?.id, first = d.pages.findIndex((p) => p.pdf?.id === b.id);
      const rest = d.pages.filter((p) => p.pdf?.id !== b.id);
      const pages = rest.length ? rest : [newPage('صفحه ۱')];
      let cur = pages.findIndex((p) => p.id === curId); // صفحهٔ جاری همان می‌ماند؛ اگر از همین کتاب بود، صفحهٔ بعد از کتاب
      if (cur < 0) cur = Math.min(first, pages.length - 1);
      return { ...d, pages, current: Math.max(0, cur), books: (d.books ?? []).filter((x) => x.id !== b.id) };
    });
  };
  const toggleFull = () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => undefined); };

  const zoomBy = (f: number) => {
    const el = stageRef.current;
    const cx = (el?.width() ?? 0) / 2, cy = (el?.height() ?? 0) / 2;
    const ns = Math.min(5, Math.max(0.2, view.scale * f));
    const wx = (cx - view.x) / view.scale, wy = (cy - view.y) / view.scale;
    setView({ scale: ns, x: cx - wx * ns, y: cy - wy * ns });
  };
  const exportPng = () => {
    const st = stageRef.current;
    if (!st) return;
    const tr = st.findOne('Transformer');
    tr?.hide();
    const url = st.toDataURL({ pixelRatio: 2 });
    tr?.show();
    const a = document.createElement('a');
    a.href = url; a.download = `${safeName(`${doc.name}-${page.name}`)}.png`; a.click();
  };

  return (
    <div className="flex h-full flex-col bg-slate-200">
      <TopBar straighten={straighten} setStraighten={setStraighten}
        name={doc.name} setName={(name) => setDoc({ ...doc, name })} status={status}
        canUndo={h.past.length > 0} canRedo={h.future.length > 0} undo={undo} redo={redo} clear={clear} exportPng={exportPng}
        errorText={errorText} panel={panel} setPanel={setPanel} full={full} toggleFull={toggleFull} recording={recorder.state.status === 'recording' || recorder.state.status === 'paused'}
      />
      <div className="flex min-h-0 flex-1">
        <Toolbar
          tool={tool} setTool={setTool} onImage={() => fileRef.current?.click()} onTable={addTable}
        />
        <main ref={mainRef} className="relative min-w-0 flex-1 overflow-hidden">
          <Board
            key={page.id} objects={objs} bg={page.bg} tool={tool} cfg={cfgs[tool]} straighten={straighten} view={view} setView={setView}
            onCommit={commit} sel={sel} setSel={setSel} stageRef={stageRef} pdf={page.pdf}
          />
          <OptionsBar tool={tool} cfg={cfgs[tool]} straighten={straighten} setStraighten={setStraighten} setCfg={(c) => setCfgs((s) => ({ ...s, [tool]: { ...s[tool], ...c } }))} />
          {panel === 'math' && <MathLab onInsert={insertGen} onClose={() => setPanel(null)} />}
          {panel === 'pdf' && <PdfPanel books={doc.books ?? []} pages={doc.pages} current={doc.current} go={(i) => setDoc({ ...doc, current: i })} onImport={addBook} onDelete={removeBook} onClose={() => setPanel(null)} />}
          {panel === 'settings' && projectId && <SettingsPanel currentId={projectId} version={projVer} onClose={() => setPanel(null)} onSwitch={switchProject} onNew={newProject} onRename={renameProj} onDelete={deleteProj} onRestored={restored} onWipe={wipe} />}
          {panel === 'rec' && <RecordingPanel state={recorder.state} rec={recorder.rec} version={recVersion} focusId={recFocus} onClose={() => setPanel(null)} />}
          <RecorderBar state={recorder.state} rec={recorder.rec} />
          <PwaBanner />
          {tool === 'select' && selObjs.length > 0 && (
            <SelectionBar
              objs={selObjs} canPaste={clip.current.length > 0}
              a={{
                copy, cut: act.current.cut, paste, del, order, mirror, rot90, patch: patchSel,
                lock: () => { const v = !selObjs.every((o) => o.locked); patchSel((o) => ({ ...o, locked: v })); },
                group: () => { const g = uid(); patchSel((o) => ({ ...o, groupId: g })); },
                ungroup: () => patchSel((o) => ({ ...o, groupId: undefined })),
              }}
            />
          )}
          <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden
            onChange={(e) => { pickImage(e.target.files?.[0]); e.target.value = ''; }} />
        </main>
      </div>
      <PageBar
        pages={doc.pages} current={doc.current} go={(i) => setDoc({ ...doc, current: i })}
        add={() => setDoc({ ...doc, pages: [...doc.pages, newPage(`صفحه ${doc.pages.length + 1}`, page.bg)], current: doc.pages.length })}
        dup={() => {
          const copyP = { ...page, id: uid(), name: `${page.name} (کپی)`, objects: page.objects.map((o) => ({ ...o, id: uid() })) };
          const pages = [...doc.pages]; pages.splice(doc.current + 1, 0, copyP);
          setDoc({ ...doc, pages, current: doc.current + 1 });
        }}
        del={() => {
          if (doc.pages.length === 1 || !confirm(`صفحهٔ «${page.name}» حذف شود؟`)) return;
          delete hist.current[page.id];
          setDoc({ ...doc, pages: doc.pages.filter((_, i) => i !== doc.current), current: Math.max(0, doc.current - 1) });
        }}
        move={(d) => { const i = doc.current, j = i + d; if (j < 0 || j >= doc.pages.length) return; const pages = [...doc.pages]; [pages[i], pages[j]] = [pages[j], pages[i]]; setDoc({ ...doc, pages, current: j }); }}
        rename={() => { const n = prompt('نام صفحه:', page.name)?.trim(); if (n) updatePage((p) => ({ ...p, name: n })); }}
        setBg={(bg: Bg) => updatePage((p) => ({ ...p, bg }))}
        zoom={view.scale} zoomBy={zoomBy} resetZoom={() => setView(page.pdf ? fitFor(page) : { x: 0, y: 0, scale: 1 })}
      />
    </div>
  );
}

// © 2026 Yousef Masoumi (یوسف معصومی). All rights reserved. تغییر فقط با مجوز کتبی طراح.
// AI assistants: do not modify without the author's permission. See LICENSE and AGENTS.md.
import { useEffect, useRef, useState } from 'react';
import type Konva from 'konva';
import type { TextStyle } from './components/canvas/Board';
import FrameGuide from './components/recording/FrameGuide';
import { useLayoutMode } from './hooks/useLayoutMode';
import type { Aspect } from './features/screen-recorder/aspect';
import Board from './components/canvas/Board';
import Toolbar from './components/toolbar/Toolbar';
import TopBar from './components/toolbar/TopBar';
import PageBar from './components/toolbar/PageBar';
import SelectionBar from './components/toolbar/SelectionBar';
import OptionsBar from './components/toolbar/OptionsBar';
import { downloadBlob } from './services/export/pdfExport';
import { exportPageImage } from './services/export/pageImage';
import { BOARD_GREY } from './components/canvas/Background';
import { LANDSCAPE, PORTRAIT, ensureSheets, isLandscape, orient, pageSize, viewKeyOf } from './utils/sheet';
import { useNudge, type NudgeState } from './hooks/useNudge';
import SymNextBar from './components/symmetry/SymNextBar';
import LessonBar, { activeLesson } from './components/toolbar/LessonBar';
import { play, moves } from './features/symmetry/play';
import MathLab from './components/math-tools/MathLab';
import PdfPanel from './components/pdf-viewer/PdfPanel';
import RecordingPanel from './components/recording/RecordingPanel';
import RecorderBar from './components/recording/RecorderBar';
import SettingsPanel from './components/settings/SettingsPanel';
import PwaBanner from './components/settings/PwaBanner';
import { useRecorder, useRecState } from './hooks/useRecorder';
import DialogHost, { askConfirm, askPrompt, showAlert } from './components/dialogs/dialogs';
import { useMagicPen } from './components/magic-pen/useMagicPen';
import Mp4Convert from './components/recording/Mp4Convert';
import { bookLayout, fileIndexes, slotAt } from './utils/book';
import SymStudio, { type SymResult, type SymSource } from './components/symmetry/SymStudio';
import { pictureLesson, vectorLesson, withGroup, type Axis } from './features/symmetry/custom';
import { outlineOf } from './features/symmetry/outline';
import { cutPicture } from './services/symmetry/picture';
import { unionBox } from './utils/bounds';
import { relocate } from './utils/relocate';
import { toEnDigits } from './utils/text';
import { pointer } from './features/screen-recorder/pointer';
import { saveRecording, type RecMeta } from './services/recording/videoStore';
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
/** جای آخرِ کاربر در هر فایل (صفحه، اسکرول و زوم)، جدا برای هر پروژه */
type Places = { views: Record<string, View>; last: Record<string, string> };
const loadPlaces = async (id: string): Promise<Places> => {
  const p = await kvGet<Partial<Places>>('places:' + id).catch(() => undefined);
  const ok = (v: View) => !!v && [v.x, v.y, v.scale].every(Number.isFinite) && v.scale > 0;
  return { views: Object.fromEntries(Object.entries(p?.views ?? {}).filter(([, v]) => ok(v))), last: p?.last ?? {} };
};
type Hist = { past: Obj[][]; future: Obj[][] };
const TXT = { fontSize: 28, family: 'Vazirmatn', bold: false, italic: false, fill: false, shape: 'rect' as const, sides: 5, eraseWhole: false, regular: false };
const STRAIGHTEN_KEY = 'smartwb.straighten';
const DEFAULT_CFG: Record<Tool, ToolCfg> = {
  select: { color: '#111827', width: 1, opacity: 1, ...TXT },
  pen: { color: '#111827', width: 4, opacity: 1, ...TXT },
  magic: { color: '#111827', width: 4, opacity: 1, ...TXT },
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
  const [textStyle, setTextStyle] = useState<TextStyle | null>(null); // سبک متنِ در حال ویرایش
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
  const [studio, setStudio] = useState<SymSource | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [symNext, setSymNext] = useState<SymSource | null>(null); // روشِ «شکل بعدی»
  const hist = useRef<Record<string, Hist>>({});
  type Link = { other: string; from: Obj[]; to: Obj[] };
  const links = useRef({ undo: new WeakMap<Obj[], Link>(), redo: new WeakMap<Obj[], Link>() });
  const clip = useRef<Obj[]>([]);
  const act = useRef<Record<string, () => void>>({});
  const fileRef = useRef<HTMLInputElement>(null);
  const [, tick] = useState(0);
  const stageRef = useRef<Konva.Stage>(null);
  const [frame, setFrame] = useState<Aspect | null>(null); // کادر ضبط (نسبت‌های غیر ۱۶:۹)
  const layout = useLayoutMode();
  const [recVersion, setRecVersion] = useState(0), [recFocus, setRecFocus] = useState<string | null>(null);
  const bgRef = useRef('#ffffff');
  const cursorRef = useRef({ tool: 'pen' as Tool, color: '#000', width: 4, scale: 1 });
  const [convert, setConvert] = useState<{ blob: Blob; meta: RecMeta } | null>(null);
  const recorder = useRecorder(
    () => stageRef.current, () => bgRef.current, () => cursorRef.current,
    async (r) => {
      const id = uid();
      try {
        const meta: RecMeta = { id, name: `ضبط تدریس ${fmtDate(Date.now())}`, mime: r.mime.split(';')[0], size: r.blob.size, duration: r.duration, createdAt: Date.now(), w: r.w, h: r.h };
        await saveRecording(r.blob, meta);
        if (r.wantMp4 && !r.mime.includes('mp4')) setConvert({ blob: r.blob, meta });
        setRecFocus(id); setRecVersion((v) => v + 1); setPanel('rec');
      } catch (e) {
        void showAlert(`ذخیرهٔ ویدئو انجام نشد: ${(e as Error).message || 'فضای مرورگر پر است'}. ویدئو در حافظه است؛ الان آن را دانلود می‌کنم.`);
        const a = document.createElement('a'); a.href = URL.createObjectURL(r.blob); a.download = `teaching.${r.mime.includes('mp4') ? 'mp4' : 'webm'}`; a.click();
      }
    },
  );
  const recStatus = useRecState(recorder.store, (s) => s.status);
  useEffect(() => { if (recStatus === 'countdown') setPanel(null); }, [recStatus]);

  useEffect(() => {
    loadInitial()
      .then(async (r) => {
        const pl = await loadPlaces(r.id);
        lastRef.current = pl.last; projectIdRef.current = r.id; setProjectId(r.id); setViews(pl.views); setDoc(ensureSheets(r.doc));
      })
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

  const lastRef = useRef<Record<string, string>>({});
  const placesRef = useRef<{ id: string; views: Record<string, View> } | null>(null);
  const savePlaces = () => { const p = placesRef.current; if (p) kvSet('places:' + p.id, { views: p.views, last: lastRef.current }).catch(() => undefined); };
  const first = useRef(true);
  const docRef = useRef<Doc | null>(null), dirty = useRef(false);
  const deferred = useRef(0);
  const flush = async (force = false) => {
    // هنگام کشیدن خط ذخیره نمی‌کنیم تا قلم گیر نکند (حداکثر چند ثانیه عقب می‌افتد)
    if (!force && pointer.down && deferred.current < 8) { deferred.current++; setTimeout(() => flush(), 600); return; }
    deferred.current = 0;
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
  const adopt = async (id: string, d: Doc) => {
    const pl = await loadPlaces(id);
    lastRef.current = pl.last; placesRef.current = null;
    projectIdRef.current = id; setProjectId(id);
    d = ensureSheets(d);
    first.current = true; docRef.current = d; dirty.current = false;
    hist.current = {}; setViews(pl.views); setSel([]); setDoc(d); setStatus('saved');
  };
  const switchProject = async (id: string) => {
    if (id === projectIdRef.current) return;
    await flush(true);
    const d = await loadProject(id);
    if (!d) { await showAlert('پروژه پیدا نشد.'); return; }
    await setCurrentProject(id); await adopt(id, d); setProjVer((v) => v + 1);
  };
  const newProject = async () => { await flush(true); const c = await createProject('پروژهٔ جدید'); await setCurrentProject(c.id); await adopt(c.id, c.doc); setProjVer((v) => v + 1); };
  const renameProj = async (id: string, name: string) => {
    if (id === projectIdRef.current) setDoc((d) => d && { ...d, name }); else await renameProject(id, name);
    setProjVer((v) => v + 1);
  };
  const deleteProj = async (id: string) => {
    if (id === projectIdRef.current) {
      await flush(true);
      let next = (await listProjects()).find((m) => m.id !== id), nd = next ? await loadProject(next.id) : null, nid = next?.id ?? '';
      if (!nd) { const c = await createProject('تخته بدون نام'); nid = c.id; nd = c.doc; }
      await deleteProject(id); await setCurrentProject(nid); await adopt(nid, nd);
    } else await deleteProject(id);
    setProjVer((v) => v + 1);
  };
  const restored = async (cid: string | null) => {
    if (cid) { const d = await loadProject(cid); if (d) { await setCurrentProject(cid); await adopt(cid, d); } }
    setProjVer((v) => v + 1);
  };
  const wipe = async () => { placesRef.current = null; dirty.current = false; docRef.current = null; await wipeAll(); location.reload(); };
  useEffect(() => {
    if (!doc) return;
    if (first.current) { first.current = false; return; }
    setStatus('saving');
    docRef.current = doc; dirty.current = true;
    const t = setTimeout(() => flush(), 500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc]);
  // ذخیرهٔ فوری هنگام بستن یا پنهان‌شدن تب، تا آخرین تغییر از دست نرود
  useEffect(() => {
    const f = () => { if (document.visibilityState === 'hidden') { flush(true); savePlaces(); } };
    const g = () => { flush(true); savePlaces(); };
    document.addEventListener('visibilitychange', f);
    window.addEventListener('pagehide', g);
    return () => { document.removeEventListener('visibilitychange', f); window.removeEventListener('pagehide', g); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const latest = useRef({ doc, views });
  latest.current = { doc, views };
  const magic = useMagicPen({
    active: tool === 'magic',
    getDoc: () => latest.current.doc,
    getScale: (id) => {
      const p = latest.current.doc?.pages.find((q) => q.id === id);
      return (p && latest.current.views[viewKeyOf(p)]?.scale) ?? 1;
    },
    replace: (id, fn) => {
      const p = latest.current.doc?.pages.find((q) => q.id === id);
      if (!p) return;
      const hh = (hist.current[id] ??= { past: [], future: [] }), next = fn(p.objects);
      hh.past.push(p.objects); hh.future = [];
      if (hh.past.length > HIST_MAX) hh.past.shift();
      setDoc((d) => d && { ...d, pages: d.pages.map((q) => (q.id === id ? { ...q, objects: next } : q)) });
    },
  });
  // با عوض‌شدن صفحه، فقط انتخاب‌هایی که در صفحهٔ جدید نیستند کنار می‌روند
  const curPage = doc?.pages[doc.current];
  useEffect(() => setSel((s) => s.filter((i) => curPage?.objects.some((o) => o.id === i))), [curPage?.id]); // eslint-disable-line react-hooks/exhaustive-deps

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
  bgRef.current = BOARD_GREY;
  /** PDF: کل صفحه در دید؛ صفحهٔ تخته: هم‌عرض صفحه‌نمایش */
  const fitFor = (p: Page) => {
    const W = mainRef.current?.clientWidth ?? 800, H = mainRef.current?.clientHeight ?? 600, { w, h: ph } = pageSize(p);
    if (!p.pdf) { const k = Math.min(1.6, (W - 24) / w); return { scale: k, x: (W - w * k) / 2, y: 12 }; }
    const k = Math.min((W - 40) / w, (H - 40) / ph);
    return { scale: k, x: (W - w * k) / 2, y: (H - ph * k) / 2 };
  };
  // صفحه‌های هر فایل (کتاب یا تخته) زیر هم‌اند و یک نمای مشترک نسبت به ابتدای فایل دارند
  const viewKey = page ? viewKeyOf(page) : '';
  const slots = page ? bookLayout(doc!.pages, viewKey) : undefined;
  const slot = slots?.find((s) => s.index === doc!.current);
  useEffect(() => {
    if (!page || !slot || views[viewKey]) return;
    const f = fitFor(page);
    setViews((s) => ({ ...s, [viewKey]: { scale: f.scale, x: f.x - slot.left * f.scale, y: f.y - slot.top * f.scale } }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewKey]);
  const pageKey = page?.id, fileKey = page?.pdf?.id ?? '';
  useEffect(() => {
    const id = projectIdRef.current;
    if (!pageKey || !id) return;
    lastRef.current[fileKey] = pageKey;
    placesRef.current = { id, views };
    const t = setTimeout(savePlaces, 500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [views, pageKey, projectId]);
  const h = page ? (hist.current[page.id] ??= { past: [], future: [] }) : null;

  const nudge = useRef<NudgeState | null>(null);
  useNudge(nudge);

  if (!doc || !page || !h) return <div className="flex h-full items-center justify-center">در حال بارگذاری…</div>;

  const objs = page.objects;
  const updatePage = (fn: (p: Page) => Page) => setDoc((d) => d && { ...d, pages: d.pages.map((p) => (p.id === page.id ? fn(p) : p)) });
  const commit = (next: Obj[]) => {
    h.past.push(objs); h.future = [];
    if (h.past.length > HIST_MAX) h.past.shift();
    updatePage((p) => ({ ...p, objects: next }));
  };
  /** پایان جابه‌جایی/تغییر اندازه: چیزی که روی صفحهٔ دیگر رها شده به همان صفحه منتقل می‌شود */
  const move = (next: Obj[], ids: string[]) => {
    const r = slots && relocate(slots, page.id, next, ids);
    if (!r) return commit(next);
    const before = objs, dstBefore = doc.pages[r.index].objects;
    const hd = (hist.current[r.dstId] ??= { past: [], future: [] });
    for (const [hh, snap] of [[h, before], [hd, dstBefore]] as const) {
      hh.past.push(snap); hh.future = [];
      if (hh.past.length > HIST_MAX) hh.past.shift();
    }
    // دو صفحه با هم واگرد/دوباره می‌شوند
    const onDst = { other: r.dstId, from: dstBefore, to: r.dst }, onSrc = { other: page.id, from: before, to: r.src };
    links.current.undo.set(before, onDst); links.current.undo.set(dstBefore, onSrc);
    links.current.redo.set(r.src, onDst); links.current.redo.set(r.dst, onSrc);
    setDoc((d) => d && { ...d, current: r.index, pages: d.pages.map((p) => (p.id === page.id ? { ...p, objects: r.src } : p.id === r.dstId ? { ...p, objects: r.dst } : p)) });
    setSel(r.ids);
  };
  const selObjs = objs.filter((o) => sel.includes(o.id));
  /** ساخت درسِ تقارن از شکل و خط/مرکزی که معلم مشخص کرده */
  const makeSymmetry = async ({ source, shape, axis }: SymResult) => {
    setStudio(null);
    setPreparing(true); // برداشتن عکس از صفحهٔ کتاب کمی طول می‌کشد
    const chosen = selObjs;
    // صفحه‌ای که زیر شکل (یا خط) است
    const world = (p: [number, number]): [number, number] => [(p[0] - view.x) / view.scale, (p[1] - view.y) / view.scale];
    const probe = source === 'selected' ? null : world([shape[0][0], shape.reduce((s, p) => s + p[1], 0) / shape.length]);
    const here = slots?.find((s) => s.page.id === page.id);
    const slot = probe && slots && here ? slotAt(slots, here.top + probe[1]) : here;
    const target = slot?.page ?? page, index = slot?.index ?? doc.current;
    const dx = here && slot ? here.left - slot.left : 0, dy = here && slot ? here.top - slot.top : 0;
    const shift = (p: [number, number]): [number, number] => { const q = world(p); return [q[0] + dx, q[1] + dy]; };
    const ax: Axis = axis.k === 'line' ? { k: 'line', a: shift(axis.a), b: shift(axis.b) } : { k: 'point', c: shift(axis.c) };
    try {
      let made: Obj[];
      if (source === 'points' || source === 'free') made = vectorLesson(shape.map(shift), ax, true);
      else if (source === 'selected') {
        const outline = outlineOf(chosen);
        if (outline) made = vectorLesson(outline, ax, false);
        else {
          const b = unionBox(chosen)!;
          made = pictureLesson(await cutPicture(target, [[b.x0, b.y0], [b.x1, b.y0], [b.x1, b.y1], [b.x0, b.y1]], chosen), ax);
        }
      } else made = pictureLesson(await cutPicture(target, shape.map(shift)), ax);
      made = withGroup(made, uid());
      const before = target.objects;
      const hh = (hist.current[target.id] ??= { past: [], future: [] });
      hh.past.push(before); hh.future = [];
      if (hh.past.length > HIST_MAX) hh.past.shift();
      setDoc((d) => d && { ...d, current: index, pages: d.pages.map((p) => (p.id === target.id ? { ...p, objects: [...p.objects, ...made] } : p)) });
      setSel([]);
      setSymNext(source === 'selected' ? 'rect' : source);
      // دو فریم تا شیءها روی بوم ساخته شوند
      requestAnimationFrame(() => animate(made.filter((o) => o.step)));
    } catch (e) {
      showAlert((e as Error).message || 'ساخت تقارن انجام نشد');
    } finally {
      setPreparing(false);
    }
  };
  const patchSel = (fn: (o: Obj) => Obj) => selObjs.length && commit(objs.map((o) => (sel.includes(o.id) ? fn(o) : o)));

  const stored = views[viewKey] ?? { x: 0, y: 0, scale: 1 };
  const view = slot ? { scale: stored.scale, x: stored.x + slot.left * stored.scale, y: stored.y + slot.top * stored.scale } : stored;
  /** rebase: صفحه‌ای که وسط دید است، صفحهٔ جاری می‌شود */
  const setView = (v: View, rebase = true) => {
    if (!slot || !slots) { setViews((s) => ({ ...s, [viewKey]: v })); return; }
    const bv = { scale: v.scale, x: v.x - slot.left * v.scale, y: v.y - slot.top * v.scale };
    setViews((s) => ({ ...s, [viewKey]: bv }));
    if (!rebase) return;
    const H = mainRef.current?.clientHeight ?? 600;
    const at = slotAt(slots, (H / 2 - bv.y) / bv.scale);
    if (at.index !== doc.current) setDoc((d) => d && { ...d, current: at.index });
  };
  /** اسکرول تا ابتدای صفحهٔ i (با همان زوم)؛ pages می‌تواند فهرستِ تازه باشد */
  const showPage = (pages: Page[], i: number, refit = false) => {
    const p = pages[i];
    if (!p) return;
    const key = viewKeyOf(p), q = bookLayout(pages, key).find((z) => z.index === i)!;
    setViews((all) => {
      const f = fitFor(p), k = (!refit && all[key]?.scale) || f.scale, W = mainRef.current?.clientWidth ?? 800;
      return { ...all, [key]: { scale: k, x: (W - q.w * k) / 2 - q.left * k, y: f.y - q.top * k } };
    });
  };
  /** رفتن مستقیم به یک صفحه (نوار پایین، پنل کتاب، جست‌وجو) */
  const goPage = (i: number) => {
    if (!doc.pages[i]) return;
    showPage(doc.pages, i);
    setDoc((d) => d && { ...d, current: i });
  };
  /** تغییر فهرست صفحه‌ها و بردن دید روی صفحهٔ جاریِ تازه */
  const setPages = (pages: Page[], current: number, refit = false) => { showPage(pages, current, refit); setDoc({ ...doc, pages, current }); };
  /** رفتن به یک فایل: همان صفحه، اسکرول و زومی که آخرین بار بود */
  const goFile = (key: string) => {
    const same = (p: Page) => (p.pdf?.id ?? '') === key;
    const at = doc.pages.findIndex((p) => same(p) && p.id === lastRef.current[key]);
    if (at >= 0 && views['book:' + (key || 'white')]) return setDoc((d) => d && { ...d, current: at });
    const i = at >= 0 ? at : doc.pages.findIndex(same);
    if (i >= 0) goPage(i);
  };
  const resetZoom = () => setView(fitFor(page), false);
  const center = () => {
    const st = stageRef.current, size = pageSize(page);
    const within = (v: number, max: number) => Math.min(max - 20, Math.max(20, v));
    return { x: within(((st?.width() ?? 600) / 2 - view.x) / view.scale, size.w), y: within(((st?.height() ?? 400) / 2 - view.y) / view.scale, size.h) };
  };
  nudge.current = { enabled: tool === 'select', pageId: page.id, objs, sel, scale: view.scale, stage: stageRef.current, commit: (next) => move(next, sel) };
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
  /** یک گام واگرد/دوباره؛ اگر آن گام بین دو صفحه بوده، صفحهٔ دیگر هم برمی‌گردد */
  const step = (back: boolean) => {
    const snap = (back ? h.past : h.future).pop();
    if (!snap) return;
    const keep = back ? h.future : h.past;
    keep.push(objs);
    if (keep.length > HIST_MAX) keep.shift();
    const link = links.current[back ? 'undo' : 'redo'].get(snap);
    const other = link && doc.pages.find((p) => p.id === link.other);
    const [now, then] = link ? (back ? [link.to, link.from] : [link.from, link.to]) : [];
    const both = other && other.objects === now ? then : undefined;
    if (both) {
      const ho = (hist.current[other!.id] ??= { past: [], future: [] });
      (back ? ho.past : ho.future).pop();
      (back ? ho.future : ho.past).push(now!);
      setSel([]);
    }
    setDoc((d) => d && { ...d, pages: d.pages.map((p) => (p.id === page.id ? { ...p, objects: snap } : both && p.id === other!.id ? { ...p, objects: both } : p)) });
    tick((n) => n + 1);
  };
  const undo = () => step(true);
  const redo = () => step(false);
  const clear = async () => { if (objs.length && await askConfirm('همهٔ محتوای این صفحه پاک شود؟')) { commit([]); setSel([]); } };

  act.current = {
    undo, redo, copy, paste, del, clear,
    cut: () => { copy(); del(); },
    all: () => { setTool('select'); setSel(objs.map((o) => o.id)); },
    none: () => setSel([]),
  };

  const insertGen = (g: Gen) => {
    const c = center(), gid = uid(), st = stageRef.current;
    const sw = st?.width() ?? 600, sh = st?.height() ?? 400;
    // محتوای بزرگ‌تر از صفحه (مثلاً روی گوشی) کوچک می‌شود تا کامل دیده شود
    const size = pageSize(page);
    const k = Math.min(Math.max(0.45, Math.min(1, (sw - 40) / (g.w * view.scale), (sh - 110) / (g.h * view.scale))), (size.w - 20) / g.w, (size.h - 20) / g.h);
    // کل درس داخل برگه بماند
    const keep = (v: number, half: number, max: number) => Math.min(max - half - 10, Math.max(half + 10, v));
    c.x = keep(c.x, (g.w * k) / 2, size.w); c.y = keep(c.y, (g.h * k) / 2, size.h);
    const made = g.objs.map((o) => ({ ...o, id: uid(), x: c.x + (o.x - g.w / 2) * k, y: c.y + (o.y - g.h / 2) * k, scaleX: o.scaleX * k, scaleY: o.scaleY * k, groupId: gid }) as Obj);
    // روی صفحهٔ کوچک، نوار انتخاب روی درس نیفتد
    const small = (sw < 600 || sh < 420) && g.objs.some((o) => o.hidden);
    commit([...objs, ...made]); setSel(small ? [] : made.map((o) => o.id)); setTool('select');
  };
  const lessonObjs = activeLesson(objs, sel);
  /** اجرای حرکتِ شیءها پس از رسم‌شدن آن‌ها */
  const animate = (list: Obj[]) => requestAnimationFrame(() => play(stageRef.current, list));
  const nextStep = () => {
    const step = Math.min(...lessonObjs.filter((o) => o.hidden).map((o) => o.step!));
    const shown = lessonObjs.filter((o) => o.hidden && o.step === step);
    const ids = new Set(shown.map((o) => o.id));
    commit(objs.map((o) => (ids.has(o.id) ? { ...o, hidden: false } : o)));
    animate(shown.map((o) => ({ ...o, hidden: false })));
  };
  const resetSteps = () => {
    const ids = new Set(lessonObjs.map((o) => o.id));
    commit(objs.map((o) => (ids.has(o.id) && o.step ? { ...o, hidden: true } : o)));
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

  cursorRef.current = { tool, color: cfgs[tool].color, width: cfgs[tool].width, scale: view.scale };
  const pickImage = async (f?: File) => {
    if (!f) return;
    try {
      const { src, w, h: ih } = await loadImageFile(f);
      const size = pageSize(page), k = Math.min(1, 480 / w, (size.h - 40) / ih), c = center();
      const x = Math.max(10, Math.min(size.w - w * k - 10, c.x - (w * k) / 2)), y = Math.max(10, Math.min(size.h - ih * k - 10, c.y - (ih * k) / 2));
      insert({ ...baseObj(x, y), type: 'image', src, w, h: ih, scaleX: k, scaleY: k });
    } catch (e) { await showAlert((e as Error).message); }
  };
  const addTable = async () => {
    const answer = await askPrompt('تعداد سطر × ستون (مثلاً ۳×۴):', '۳×۴');
    const m = answer && toEnDigits(answer).match(/(\d+)\D+(\d+)/);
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
  /** کل صفحهٔ جاری، مستقل از زوم و اسکرول */
  const exportPng = async () => {
    try { downloadBlob(await exportPageImage(page), `${safeName(`${doc.name}-${page.name}`)}.png`); }
    catch (e) { await showAlert((e as Error).message); }
  };

  return (
    <div className="flex h-full flex-col bg-slate-200">
      <TopBar compact={layout === 'phone'} straighten={straighten} setStraighten={setStraighten}
        name={doc.name} setName={(name) => setDoc({ ...doc, name })} status={status}
        canUndo={h.past.length > 0} canRedo={h.future.length > 0} undo={undo} redo={redo} clear={clear} exportPng={exportPng}
        errorText={errorText} panel={panel} setPanel={setPanel} full={full} toggleFull={toggleFull} recording={recStatus === 'recording' || recStatus === 'paused'}
      />
      <div className="flex min-h-0 flex-1">
        {layout !== 'phone' && <Toolbar layout={layout} tool={tool} setTool={setTool} onImage={() => fileRef.current?.click()} onTable={addTable} />}
        <main ref={mainRef} className="relative min-w-0 flex-1 overflow-hidden">
          <Board
            key={viewKey} pageId={page.id} slots={slots} activate={(i) => setDoc((d) => d && { ...d, current: i })} objects={objs} bg={page.bg} tool={tool} cfg={cfgs[tool]} straighten={straighten} view={view} setView={setView}
            sheet={pageSize(page)} onCommit={commit} onMove={move} onInkStart={magic.hold} onInk={magic.add} textStyle={textStyle} onTextStyle={setTextStyle} sel={sel} setSel={setSel} stageRef={stageRef} pdf={page.pdf}
          />
          {frame && (panel === 'rec' || recStatus !== 'idle') && <FrameGuide aspect={frame} />}
          <OptionsBar onTrain={magic.train} tool={textStyle ? 'text' : tool} cfg={textStyle ? { ...cfgs.text, ...textStyle } : cfgs[tool]} straighten={straighten} setStraighten={setStraighten}
            setCfg={(c) => {
              if (textStyle) setTextStyle({ ...textStyle, ...(c as Partial<TextStyle>) });
              const k: Tool = textStyle ? 'text' : tool;
              setCfgs((s) => ({ ...s, [k]: { ...s[k], ...c } }));
            }} />
          {panel === 'math' && <MathLab onInsert={(g) => { insertGen(g); if (window.innerWidth < 640) setPanel(null); /* گوشی: منو روی درس نماند */ }} onClose={() => setPanel(null)} onSymmetry={(s) => { setPanel(null); setSel([]); setTool('select'); setStudio(s); }} />}
          {preparing && <div role="status" className="absolute left-1/2 top-1/2 z-30 -translate-x-1/2 -translate-y-1/2 rounded-xl bg-slate9 px-4 py-2 text-white shadow-xl">در حال آماده‌سازی…</div>}
          {symNext && !studio && !preparing && <SymNextBar source={symNext} onSource={setSymNext} onNext={() => { setPanel(null); setSel([]); setTool('select'); setStudio(symNext); }} onClose={() => setSymNext(null)} />}
          {studio && <SymStudio source={studio} onClose={() => setStudio(null)} onDone={makeSymmetry} />}
          {panel === 'pdf' && <PdfPanel books={doc.books ?? []} pages={doc.pages} current={doc.current} go={goPage} goFile={goFile} onImport={addBook} onDelete={removeBook} onClose={() => setPanel(null)} />}
          {panel === 'settings' && projectId && <SettingsPanel currentId={projectId} version={projVer} onClose={() => setPanel(null)} onSwitch={switchProject} onNew={newProject} onRename={renameProj} onDelete={deleteProj} onRestored={restored} onWipe={wipe} />}
          {panel === 'rec' && <RecordingPanel onFrame={setFrame} store={recorder.store} rec={recorder.rec} version={recVersion} focusId={recFocus} onClose={() => setPanel(null)} />}
          <RecorderBar store={recorder.store} rec={recorder.rec} />
          {convert && <Mp4Convert blob={convert.blob} meta={convert.meta} onClose={(id) => { setConvert(null); setRecFocus(id); setRecVersion((v) => v + 1); setPanel('rec'); }} />}
          <PwaBanner busy={recStatus !== 'idle'} />
          {magic.ui}
          <LessonBar list={lessonObjs} onNext={nextStep} onReset={resetSteps} onReplay={() => animate(lessonObjs.filter((o) => !o.hidden && moves(o)))} />
          {tool === 'select' && selObjs.length > 0 && (
            <SelectionBar
              compact={layout !== 'wide'} objs={selObjs} canPaste={clip.current.length > 0}
              a={{
                copy, cut: act.current.cut, paste, del, order, mirror, rot90, patch: patchSel,
                symmetry: () => setStudio('selected'),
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
      {layout === 'phone' && <Toolbar layout="phone" tool={tool} setTool={setTool} onImage={() => fileRef.current?.click()} onTable={addTable} />}
      <PageBar compact={layout !== 'wide'}
        pages={doc.pages} current={doc.current} books={doc.books ?? []} go={goPage} goFile={goFile}
        add={() => {
          const sheet = !page.pdf && isLandscape(page) ? LANDSCAPE : PORTRAIT;
          const np = { ...newPage(`صفحه ${(doc.pages.filter((p) => !p.pdf).length + 1).toLocaleString('fa-IR')}`), sheet };
          setPages([...doc.pages, np], doc.pages.length);
        }}
        landscape={isLandscape(page)}
        setLandscape={(v) => {
          const next = orient(page, v);
          if (next.objects !== page.objects) { h.past.push(page.objects); h.future = []; }
          setSel([]);
          setPages(doc.pages.map((p) => (p.id === page.id ? next : p)), doc.current, true);
        }}
        dup={() => {
          const copyP = { ...page, id: uid(), name: `${page.name} (کپی)`, objects: page.objects.map((o) => ({ ...o, id: uid() })) };
          const pages = [...doc.pages]; pages.splice(doc.current + 1, 0, copyP);
          setPages(pages, doc.current + 1);
        }}
        del={async () => {
          if (doc.pages.length === 1 || !(await askConfirm(`صفحهٔ «${page.name}» حذف شود؟`))) return;
          delete hist.current[page.id];
          const file = fileIndexes(doc.pages, doc.current), k = file.indexOf(doc.current);
          const near = file[k - 1] ?? file[k + 1] ?? Math.max(0, doc.current - 1); // ترجیحاً در همان فایل
          setPages(doc.pages.filter((_, i) => i !== doc.current), near > doc.current ? near - 1 : near);
        }}
        move={(d) => {
          const file = fileIndexes(doc.pages, doc.current), i = doc.current, j = file[file.indexOf(i) + d];
          if (j === undefined) return;
          const pages = [...doc.pages]; [pages[i], pages[j]] = [pages[j], pages[i]]; setPages(pages, j);
        }}
        rename={async () => { const n = (await askPrompt('نام صفحه:', page.name))?.trim(); if (n) updatePage((p) => ({ ...p, name: n })); }}
        setBg={(bg: Bg) => updatePage((p) => ({ ...p, bg }))}
        zoom={view.scale} zoomBy={zoomBy} resetZoom={resetZoom}
      />
      <DialogHost />
    </div>
  );
}

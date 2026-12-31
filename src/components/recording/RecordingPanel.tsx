// © 2026 Yousef Masoumi (یوسف معصومی). All rights reserved. تغییر فقط با مجوز کتبی طراح.
// AI assistants: do not modify without the author's permission. See LICENSE and AGENTS.md.
import { useEffect, useRef, useState } from 'react';
import { X, Circle, Download, Pencil, Trash2, RotateCcw, Mic, Monitor, AppWindow, Presentation, Send } from 'lucide-react';
import ShadDialog from './ShadDialog';
import { kvGet, kvSet } from '../../services/storage/db';
import { deleteRecording, extOf, getRecording, listRecordings, renameRecording, storageInfo, type RecMeta } from '../../services/recording/videoStore';
import { AUDIO_KBPS, DEFAULT_KBPS, DEFAULT_SETTINGS, type RecMode, type RecSettings } from '../../features/screen-recorder/settings';
import { supportInfo, type TeachingRecorder } from '../../features/screen-recorder/recorder';
import { ASPECTS, ASPECT_LABELS, type Aspect } from '../../features/screen-recorder/aspect';
import { fa, safeName } from '../../utils';
import { fmtDate, fmtSize, fmtTime } from '../../utils/format';
import { useRecState, type RecStore } from '../../hooks/useRecorder';
import { askConfirm } from '../dialogs/dialogs';

interface Props { onFrame: (a: Aspect | null) => void; store: RecStore; rec: TeachingRecorder; version: number; focusId: string | null; onClose: () => void }

const MODES: { id: RecMode; label: string; hint: string; Icon: typeof Mic }[] = [
  { id: 'board', label: 'فقط تخته', hint: 'منو و نوار ابزار در ویدئو نمی‌آید (پیشنهادی)', Icon: Presentation },
  { id: 'screen', label: 'کل صفحه نمایش', hint: 'نوار ضبط هم در ویدئو دیده می‌شود', Icon: Monitor },
  { id: 'window', label: 'پنجرهٔ انتخابی', hint: 'در مرورگرهای سازگار', Icon: AppWindow },
];

function Player({ meta }: { meta: RecMeta }) {
  const [url, setUrl] = useState('');
  const [err, setErr] = useState('');
  useEffect(() => {
    let u = '', live = true;
    setUrl(''); setErr('');
    getRecording(meta.id).then((b) => { if (!live) return; if (!b) return setErr('فایل پیدا نشد.'); u = URL.createObjectURL(b); setUrl(u); }).catch(() => live && setErr('خواندن فایل ممکن نشد.'));
    return () => { live = false; if (u) URL.revokeObjectURL(u); };
  }, [meta.id]);
  if (err) return <p className="rounded-md bg-red-50 p-2 text-sm text-red-700">{err}</p>;
  // فایل‌های ضبط‌شدهٔ مرورگر طول ندارند؛ این ترفند طول و جست‌وجو را فعال می‌کند
  const fix = (v: HTMLVideoElement) => {
    if (v.duration === Infinity) { v.currentTime = 1e101; v.ontimeupdate = () => { v.ontimeupdate = null; v.currentTime = 0; }; }
  };
  return url ? <video key={url} src={url} controls onLoadedMetadata={(e) => fix(e.currentTarget)} className="aspect-video w-full rounded-lg bg-black object-contain" /> : <div className="aspect-video w-full animate-pulse rounded-lg bg-slate-200" />;
}

export default function RecordingPanel({ store: recStore, rec, version, focusId, onClose, onFrame }: Props) {
  const state = useRecState(recStore, (s) => s);
  const [tab, setTab] = useState<'rec' | 'videos'>('rec');
  const [cfg, setCfg] = useState<RecSettings>(DEFAULT_SETTINGS);
  const [mics, setMics] = useState<MediaDeviceInfo[]>([]);
  const [list, setList] = useState<RecMeta[]>([]);
  const [sel, setSel] = useState<string | null>(null);
  const [store, setStore] = useState<{ used: number; quota: number } | null>(null);
  const [rn, setRn] = useState<{ id: string; v: string } | null>(null);
  const [micMsg, setMicMsg] = useState('');
  const [shad, setShad] = useState<RecMeta | null>(null);
  const loaded = useRef(false);
  const sup = supportInfo();
  const busy = state.status !== 'idle';

  useEffect(() => {
    kvGet<RecSettings>('rec-settings').then((s) => { if (s) setCfg({ ...DEFAULT_SETTINGS, ...s }); }).finally(() => { loaded.current = true; }).catch(() => undefined);
    refreshMics();
  }, []);
  useEffect(() => { if (loaded.current) kvSet('rec-settings', cfg).catch(() => undefined); }, [cfg]);
  useEffect(() => { onFrame(cfg.mode === 'board' && cfg.aspect !== '16:9' ? cfg.aspect : null); }, [cfg.mode, cfg.aspect]); // eslint-disable-line react-hooks/exhaustive-deps
  const reload = () => { listRecordings().then(setList).catch(() => undefined); storageInfo().then(setStore); };
  useEffect(() => { reload(); }, [version]);
  useEffect(() => { if (focusId) { setTab('videos'); setSel(focusId); } }, [focusId]);

  const refreshMics = () => navigator.mediaDevices?.enumerateDevices?.().then((d) => setMics(d.filter((x) => x.kind === 'audioinput'))).catch(() => undefined);
  const askMic = async () => {
    setMicMsg('');
    try { (await navigator.mediaDevices.getUserMedia({ audio: true })).getTracks().forEach((t) => t.stop()); await refreshMics(); setMicMsg('دسترسی میکروفون فعال شد.'); }
    catch { setMicMsg('اجازهٔ میکروفون داده نشد یا میکروفونی وصل نیست.'); }
  };
  const set = (p: Partial<RecSettings>) => setCfg((c) => ({ ...c, ...p }));
  const perMin = ((cfg.videoKbps + (cfg.mic ? AUDIO_KBPS : 0)) * 60) / 8 / 1024;
  const cur = list.find((m) => m.id === sel) ?? null;

  const download = async (m: RecMeta) => {
    const b = await getRecording(m.id);
    if (!b) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(b); a.download = `${safeName(m.name, 'teaching')}.${extOf(m.mime)}`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  };
  const remove = async (m: RecMeta) => { if (!(await askConfirm(`ویدئوی «${m.name}» حذف شود؟`))) return; await deleteRecording(m.id); if (sel === m.id) setSel(null); reload(); };
  const doRename = async () => { if (!rn) return; const n = rn.v.trim(); if (n) await renameRecording(rn.id, n); setRn(null); reload(); };

  const tabBtn = (id: 'rec' | 'videos', label: string) => (
    <button role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`flex-1 rounded-lg py-1.5 text-sm ${tab === id ? 'bg-slate9 text-white' : 'hover:bg-slate-100'}`}>{label}</button>
  );
  const lbl = 'flex flex-col gap-1 text-xs text-slate-600';
  const inp = 'rounded-md border border-slate-300 px-2 py-1.5 text-sm text-black';

  return (
    <section aria-label="ضبط تدریس" className="absolute bottom-2 left-2 top-2 z-20 flex w-[22rem] max-w-[calc(100%-1rem)] flex-col rounded-2xl bg-white p-3 shadow-2xl">
      <header className="mb-2 flex items-center justify-between">
        <h2 className="text-base font-bold">ضبط تدریس</h2>
        <button onClick={onClose} aria-label="بستن" className="rounded-lg p-1.5 hover:bg-slate-100"><X size={18} /></button>
      </header>
      <div role="tablist" className="mb-3 flex gap-1 rounded-xl bg-slate-100 p-1">{tabBtn('rec', 'ضبط جدید')}{tabBtn('videos', `ویدئوها (${fa(list.length)})`)}</div>

      {tab === 'rec' && (
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto pe-1">
          {!sup.recorder && <p role="alert" className="rounded-md bg-red-50 p-2 text-sm text-red-700">این مرورگر ضبط را پشتیبانی نمی‌کند. از Chrome یا Edge نسخهٔ جدید استفاده کنید.</p>}
          {state.error && <p role="alert" className="rounded-md bg-red-50 p-2 text-sm text-red-700">{state.error}</p>}
          <fieldset className="flex flex-col gap-1.5">
            <legend className="mb-1 text-sm font-bold">چه چیزی ضبط شود؟</legend>
            {MODES.map(({ id, label, hint, Icon }) => {
              const off = id !== 'board' && !sup.display;
              return (
                <label key={id} className={`flex cursor-pointer items-start gap-2 rounded-lg border p-2 ${cfg.mode === id ? 'border-accent bg-teal-50' : 'border-slate-200'} ${off ? 'opacity-40' : ''}`}>
                  <input type="radio" name="mode" className="mt-1" checked={cfg.mode === id} disabled={off} onChange={() => set({ mode: id })} />
                  <Icon size={18} className="mt-0.5 shrink-0" />
                  <span className="text-sm">{label}<span className="block text-xs text-slate-500">{off ? 'در این دستگاه پشتیبانی نمی‌شود' : hint}</span></span>
                </label>
              );
            })}
          </fieldset>

          <div className="grid grid-cols-2 gap-x-3 gap-y-2">
            <label className={lbl}>کیفیت
              <select className={inp} value={cfg.height} onChange={(e) => { const h = +e.target.value as RecSettings['height']; set({ height: h, videoKbps: DEFAULT_KBPS[h] }); }}>
                <option value={480}>۴۸۰p (کم‌حجم)</option><option value={720}>۷۲۰p (پیشنهادی)</option><option value={1080}>۱۰۸۰p</option>
              </select>
            </label>
            <label className={lbl}>نرخ فریم
              <select className={inp} value={cfg.fps} onChange={(e) => set({ fps: +e.target.value as 15 | 25 | 30 })}><option value={15}>۱۵ (سیستم ضعیف)</option><option value={25}>۲۵ (پیشنهادی)</option><option value={30}>۳۰</option></select>
            </label>
            <label className={`${lbl} col-span-2`}>نسبت تصویر
              <select className={inp} value={cfg.aspect} onChange={(e) => set({ aspect: e.target.value as Aspect })}>
                {ASPECTS.map((a) => <option key={a} value={a}>{ASPECT_LABELS[a]}</option>)}
              </select>
              {cfg.mode === 'board' && cfg.aspect !== '16:9' && <span className="text-teal-700">فقط داخل کادرِ روی تخته ضبط می‌شود.</span>}
            </label>
          </div>

          <div className="flex flex-col gap-2 rounded-lg border border-slate-200 p-2">
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={cfg.mic} onChange={(e) => set({ mic: e.target.checked })} /><Mic size={16} />ضبط صدای میکروفون {!cfg.mic && <b className="text-amber-700">(بدون صدا)</b>}</label>
            {cfg.mic && (
              <>
                <label className={lbl}>میکروفون
                  <select className={inp} value={cfg.deviceId} onChange={(e) => set({ deviceId: e.target.value })}>
                    <option value="">پیش‌فرض دستگاه</option>
                    {mics.filter((m) => m.deviceId && m.deviceId !== 'default').map((m, i) => <option key={m.deviceId} value={m.deviceId}>{m.label || `میکروفون ${fa(i + 1)}`}</option>)}
                  </select>
                </label>
                <button onClick={askMic} className="self-start rounded-md border border-slate-300 px-2 py-1 text-xs hover:bg-slate-50">دسترسی به میکروفون و به‌روزرسانی فهرست</button>
                {micMsg && <p role="status" className="text-xs text-slate-600">{micMsg}</p>}
              </>
            )}
          </div>

          <label className={lbl}>قالب فایل
            <select className={inp} value={cfg.format === 'webm' ? 'webm' : 'mp4'} onChange={(e) => set({ format: e.target.value as RecSettings['format'] })}>
              <option value="mp4">MP4 (آمادهٔ ارسال در شاد)</option>
              <option value="webm">WebM</option>
            </select>
            {cfg.format !== 'webm' && cfg.height > 720 && <span className="text-amber-700">خروجی MP4 آمادهٔ شاد حداکثر ۷۲۰p است.</span>}
          </label>
          {cfg.mode === 'board' && (
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={cfg.cursor} onChange={(e) => set({ cursor: e.target.checked })} />نمایش مکان‌نما (مداد) در ویدئو</label>
          )}
          {cfg.mode === 'board' && (
            <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={cfg.light} onChange={(e) => set({ light: e.target.checked })} />
              <span>حالت سبک<span className="block text-xs text-slate-500">فقط اگر قلم هنگام ضبط کند می‌شود روشن کنید.</span></span></label>
          )}

          <details className="rounded-lg border border-slate-200 p-2 text-sm">
            <summary className="cursor-pointer">تنظیمات پیشرفته (نرخ بیت)</summary>
            <div className="mt-2 flex flex-col gap-2">
              <label className={lbl}>نرخ بیت تصویر: {fa(cfg.videoKbps)} کیلوبیت بر ثانیه
                <input type="range" min={200} max={5000} step={50} value={cfg.videoKbps} onChange={(e) => set({ videoKbps: +e.target.value })} />
              </label>
              <button onClick={() => set({ videoKbps: DEFAULT_KBPS[cfg.height] })} className="self-start text-xs text-accent underline">بازگشت به مقدار پیشنهادی</button>
            </div>
          </details>
          <p className="text-xs text-slate-500">حجم تقریبی: حدود {perMin.toLocaleString('fa-IR', { maximumFractionDigits: 1 })} مگابایت در هر دقیقه. تنظیمات پیش‌فرض برای ارسال در شاد بهینه است.</p>

          <button disabled={busy || !sup.recorder} onClick={() => rec.start(cfg)} className="mt-auto flex items-center justify-center gap-2 rounded-lg bg-red-600 py-2.5 font-bold text-white hover:bg-red-500 disabled:opacity-50">
            <Circle size={16} fill="currentColor" />شروع ضبط
          </button>
          <p className="text-xs text-slate-500">با زدن این دکمه، مرورگر برای ضبط صفحه و میکروفون اجازه می‌گیرد و ضبط پس از شمارش معکوس شروع می‌شود. فایل فقط روی همین دستگاه می‌ماند.</p>
        </div>
      )}

      {tab === 'videos' && (
        <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pe-1">
          {!list.length && <p className="text-sm text-slate-500">هنوز ویدئویی ضبط نشده است.</p>}
          {cur && (
            <div className="flex flex-col gap-2 rounded-xl border border-slate-200 p-2">
              <Player meta={cur} />
              <div className="text-xs text-slate-600">
                {fmtTime(cur.duration)} • {fmtSize(cur.size)} • {fa(Math.min(cur.w, cur.h) || cur.h)}p • {extOf(cur.mime) === 'mp4' ? 'MP4' : 'WebM'}
                {extOf(cur.mime) === 'webm' && <span className="mt-0.5 block text-amber-700">این فایل WebM است؛ برای ارسال در شاد با دکمهٔ «آماده‌سازی برای شاد» آن را به MP4 تبدیل کنید.</span>}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {extOf(cur.mime) === 'webm' && <button onClick={() => setShad(cur)} className="flex items-center gap-1 rounded-lg bg-accent px-3 py-1.5 text-sm font-bold text-white"><Send size={16} />آماده‌سازی برای شاد</button>}
                <button onClick={() => download(cur)} className="flex items-center gap-1 rounded-lg bg-slate9 px-3 py-1.5 text-sm text-white"><Download size={16} />دانلود</button>
                <button onClick={async () => { if (await askConfirm('این ویدئو حذف شود و ضبط جدیدی انجام دهید؟')) { remove(cur).then(() => setTab('rec')); } }} className="flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-50"><RotateCcw size={16} />ضبط مجدد</button>
              </div>
            </div>
          )}
          <ul className="flex flex-col gap-1">
            {list.map((m) => (
              <li key={m.id} className={`rounded-lg border p-2 ${m.id === sel ? 'border-accent bg-teal-50' : 'border-slate-200'}`}>
                {rn?.id === m.id ? (
                  <form onSubmit={(e) => { e.preventDefault(); doRename(); }} className="flex gap-1">
                    <input autoFocus aria-label="نام ویدئو" value={rn.v} onChange={(e) => setRn({ id: m.id, v: e.target.value })} onBlur={doRename} className={`${inp} min-w-0 flex-1`} />
                  </form>
                ) : (
                  <div className="flex items-center gap-1">
                    <button onClick={() => setSel(m.id)} className="min-w-0 flex-1 text-start">
                      <span className="block truncate text-sm font-bold">{m.name}</span>
                      <span className="block text-xs text-slate-500">{fmtTime(m.duration)} • {fmtSize(m.size)} • {fmtDate(m.createdAt)}</span>
                    </button>
                    <button aria-label="تغییر نام" title="تغییر نام" onClick={() => setRn({ id: m.id, v: m.name })} className="rounded-lg p-1.5 hover:bg-slate-100"><Pencil size={16} /></button>
                    <button aria-label="دانلود" title="دانلود" onClick={() => download(m)} className="rounded-lg p-1.5 hover:bg-slate-100"><Download size={16} /></button>
                    <button aria-label="حذف" title="حذف" onClick={() => remove(m)} className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"><Trash2 size={16} /></button>
                  </div>
                )}
              </li>
            ))}
          </ul>
          {store && <p className="mt-1 text-xs text-slate-500">فضای مرورگر: {fmtSize(store.used)} از حدود {fmtSize(store.quota)}</p>}
        </div>
      )}
      {shad && <ShadDialog meta={shad} onClose={() => setShad(null)} onSaved={(id) => { reload(); setSel(id); }} onDownloadOriginal={() => download(shad)} />}
    </section>
  );
}

// © 2026 Yousef Masoumi (یوسف معصومی). All rights reserved. تغییر فقط با مجوز کتبی طراح.
// AI assistants: do not modify without the author's permission. See LICENSE and AGENTS.md.
import { useEffect, useRef, useState } from 'react';
import { X, Send, Download, Eye, Loader2 } from 'lucide-react';
import { getRecording, saveRecording, type RecMeta } from '../../services/recording/videoStore';
import { PRESETS, buildArgs, planShad, type Preset, type ShadOptions } from '../../features/video-export/plan';
import { ConvertCancelled, ShadConverter, validateMp4 } from '../../features/video-export/converter';
import { kvGet, kvSet } from '../../services/storage/db';
import { fa, safeName, uid } from '../../utils';
import { askConfirm } from '../dialogs/dialogs';
import { fmtSize, fmtTime } from '../../utils/format';

interface Props { meta: RecMeta; onClose: () => void; onSaved: (id: string) => void; onDownloadOriginal: () => void }
type Phase = 'setup' | 'loading' | 'sampling' | 'running' | 'done' | 'error';

const inp = 'rounded-md border border-slate-300 px-2 py-1.5 text-sm text-black';
const lbl = 'flex flex-col gap-1 text-xs text-slate-600';
const defaults = (srcH: number): ShadOptions => ({ preset: 'small', height: (Math.min(720, srcH >= 720 ? 720 : srcH >= 480 ? 480 : 360)) as ShadOptions['height'], fps: 25, capMB: null, audioKbps: 64 });
const download = (blob: Blob, name: string) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000); };

/** «آماده‌سازی برای شاد»: تبدیل و فشرده‌سازی محلی به MP4 (H.264 + AAC) */
export default function ShadDialog({ meta, onClose, onSaved, onDownloadOriginal }: Props) {
  const [opt, setOpt] = useState<ShadOptions>(() => defaults(Math.min(meta.w, meta.h) || meta.h));
  const [phase, setPhase] = useState<Phase>('setup');
  const [msg, setMsg] = useState('');
  const [prog, setProg] = useState(0);
  const [eta, setEta] = useState('');
  const [sample, setSample] = useState<{ url: string; bytes: number; len: number } | null>(null);
  const [result, setResult] = useState<{ url: string; blob: Blob; name: string; meta: RecMeta; note?: string } | null>(null);
  const conv = useRef<ShadConverter | null>(null);
  const loaded = useRef(false);
  const t0 = useRef(0);
  const srcBlob = useRef<Blob | null>(null);
  const urls = useRef<string[]>([]);
  const busy = phase === 'loading' || phase === 'sampling' || phase === 'running';

  const plan = planShad({ duration: meta.duration, w: meta.w, h: meta.h }, opt);
  const projected = sample ? Math.round((sample.bytes / sample.len) * meta.duration) : null;

  useEffect(() => {
    kvGet<ShadOptions>('shad-options').then((o) => { if (o) setOpt({ ...defaults(Math.min(meta.w, meta.h) || meta.h), ...o, height: Math.min(o.height, Math.min(meta.w, meta.h) >= 720 ? 1080 : 720) as ShadOptions['height'] }); }).catch(() => undefined);
    return () => { conv.current?.dispose(); urls.current.forEach((u) => URL.revokeObjectURL(u)); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { kvSet('shad-options', opt).catch(() => undefined); }, [opt]);

  const set = (p: Partial<ShadOptions>) => { setOpt((o) => ({ ...o, ...p })); setSample(null); };
  const usePreset = (p: Preset) => set({ preset: p, height: PRESETS[p].height, fps: PRESETS[p].fps });
  const keepUrl = (b: Blob) => { const u = URL.createObjectURL(b); urls.current.push(u); return u; };

  const ensure = async () => {
    if (loaded.current && conv.current) return;
    setPhase('loading'); setMsg('در حال آماده‌سازی موتور تبدیل (بار اول چند ثانیه طول می‌کشد)…');
    const b = srcBlob.current ?? (srcBlob.current = (await getRecording(meta.id)) ?? null);
    if (!b) throw new Error('فایل ویدئو پیدا نشد.');
    const c = new ShadConverter(b);
    conv.current = c;
    await c.load();
    loaded.current = true;
  };
  const fail = (e: unknown) => {
    if (e instanceof ConvertCancelled) { conv.current = null; loaded.current = false; setPhase('setup'); setMsg('تبدیل لغو شد.'); return; }
    conv.current?.dispose(); conv.current = null; loaded.current = false;
    const m = (e as Error).message || 'خطای ناشناخته';
    setMsg(`${m} فایل اصلی دست‌نخورده حفظ شد و می‌توانید همان را دانلود کنید.`);
    setPhase('error');
  };

  const makeSample = async () => {
    try {
      await ensure();
      setPhase('sampling'); setMsg('در حال ساخت نمونهٔ ۸ ثانیه‌ای…'); setProg(0);
      const len = Math.min(8, meta.duration), start = Math.max(0, Math.min(meta.duration / 2 - len / 2, meta.duration - len));
      conv.current!.onTime = (s) => setProg(Math.min(0.99, s / len));
      const data = await conv.current!.run(buildArgs(conv.current!.inName, 'sample.mp4', plan, { start, length: len }), 'sample.mp4');
      const blob = new Blob([data], { type: 'video/mp4' });
      const v = await validateMp4(blob, len);
      if (!v.ok) throw new Error(v.note || 'نمونه معتبر نبود.');
      setSample((s) => { if (s) URL.revokeObjectURL(s.url); return { url: keepUrl(blob), bytes: blob.size, len }; });
      setPhase('setup'); setMsg('');
    } catch (e) { fail(e); }
  };

  const convert = async () => {
    try {
      await ensure();
      setPhase('running'); setMsg('در حال تبدیل… لطفاً این پنجره را نبندید.'); setProg(0); setEta(''); t0.current = Date.now();
      conv.current!.onTime = (s) => {
        const p = Math.min(0.99, s / meta.duration); setProg(p);
        const el = (Date.now() - t0.current) / 1000;
        setEta(p > 0.03 ? `زمان باقی‌مانده حدود ${fmtTime((el * (1 - p)) / p)}` : '');
      };
      const data = await conv.current!.run(buildArgs(conv.current!.inName, 'out.mp4', plan), 'out.mp4');
      const blob = new Blob([data], { type: 'video/mp4' });
      setMsg('در حال بررسی سلامت فایل…');
      const v = await validateMp4(blob, meta.duration);
      if (!v.ok) throw new Error((v.note || 'فایل خروجی سالم نبود') + ' خروجی ذخیره نشد.');
      const name = `${meta.name} – شاد`;
      const nm: RecMeta = { id: uid(), name, mime: 'video/mp4', size: blob.size, duration: v.duration || meta.duration, createdAt: Date.now(), w: v.w || plan.width, h: v.h || plan.height };
      await saveRecording(blob, nm);
      conv.current?.dispose(); conv.current = null; loaded.current = false;
      const over = opt.capMB && blob.size > opt.capMB * 1024 * 1024;
      setResult({ url: keepUrl(blob), blob, name: `${safeName(name, 'teaching')}.mp4`, meta: nm, note: v.note ?? (over ? `حجم نهایی کمی بیش از سقف (${fa(opt.capMB!)} مگابایت) شد؛ سقف را کمی کمتر بگیرید یا کیفیت را پایین‌تر بیاورید.` : undefined) });
      setProg(1); setPhase('done'); setMsg('');
      onSaved(nm.id);
    } catch (e) { fail(e); }
  };

  const close = async () => {
    if (busy && !(await askConfirm('تبدیل در حال انجام است. لغو شود؟'))) return;
    conv.current?.cancel(); onClose();
  };
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });

  const pct = Math.round(prog * 100);
  const big = meta.size > 300 * 1024 * 1024;
  const heights = ([360, 480, 720, 1080] as const).filter((h) => h <= Math.max(360, Math.min(meta.w, meta.h) || meta.h));

  return (
    <div role="dialog" aria-modal="true" aria-label="آماده‌سازی برای شاد" className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3">
      <div className="flex max-h-full w-full max-w-2xl flex-col gap-3 overflow-y-auto rounded-2xl bg-white p-4 shadow-2xl">
        <header className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-base font-bold"><Send size={18} />آماده‌سازی برای شاد</h2>
          <button onClick={close} aria-label="بستن" className="rounded-lg p-1.5 hover:bg-slate-100"><X size={18} /></button>
        </header>
        <p className="text-xs text-slate-600">«{meta.name}» • {fmtTime(meta.duration)} • {fmtSize(meta.size)} • {fa(Math.min(meta.w, meta.h) || meta.h)}p • {meta.mime.includes('mp4') ? 'MP4' : 'WebM'}. تبدیل روی همین دستگاه انجام می‌شود و فایلی به اینترنت فرستاده نمی‌شود.</p>

        {phase !== 'done' && (
          <>
            <div className="grid grid-cols-2 gap-x-3 gap-y-2 sm:grid-cols-4">
              <label className={`${lbl} col-span-2`}>الگوی آماده
                <select className={inp} disabled={busy} value={opt.preset} onChange={(e) => usePreset(e.target.value as Preset)}>
                  {(Object.keys(PRESETS) as Preset[]).map((k) => <option key={k} value={k}>{PRESETS[k].label}</option>)}
                </select>
              </label>
              <label className={lbl}>وضوح
                <select className={inp} disabled={busy} value={opt.height} onChange={(e) => set({ height: +e.target.value as ShadOptions['height'] })}>
                  {heights.map((h) => <option key={h} value={h}>{fa(h)}p</option>)}
                </select>
              </label>
              <label className={lbl}>نرخ فریم
                <select className={inp} disabled={busy} value={opt.fps} onChange={(e) => set({ fps: +e.target.value as ShadOptions['fps'] })}>
                  {[15, 20, 25, 30].map((f) => <option key={f} value={f}>{fa(f)}</option>)}
                </select>
              </label>
              <label className={lbl}>صدا
                <select className={inp} disabled={busy} value={opt.audioKbps} onChange={(e) => set({ audioKbps: +e.target.value as ShadOptions['audioKbps'] })}>
                  <option value={64}>۶۴ کیلوبیت (پیشنهادی)</option><option value={48}>۴۸ کیلوبیت (کم‌حجم)</option><option value={96}>۹۶ کیلوبیت</option><option value={0}>بدون صدا</option>
                </select>
              </label>
              <div className={`${lbl} col-span-2`}>
                <label className="flex items-center gap-2 text-sm text-black"><input type="checkbox" disabled={busy} checked={opt.capMB !== null} onChange={(e) => set({ capMB: e.target.checked ? 20 : null })} />تعیین سقف حجم خروجی</label>
                {opt.capMB !== null && (
                  <div className="flex flex-wrap items-center gap-1">
                    <input type="number" min={1} max={2000} disabled={busy} value={opt.capMB} onChange={(e) => set({ capMB: Math.max(1, +e.target.value || 1) })} className={`${inp} w-20`} aria-label="سقف حجم (مگابایت)" /> مگابایت
                    {[10, 20, 50, 100].map((v) => <button key={v} disabled={busy} onClick={() => set({ capMB: v })} className="rounded border border-slate-300 px-1.5 py-0.5 text-xs hover:bg-slate-50">{fa(v)}</button>)}
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-lg bg-slate-50 p-2 text-sm">
              <div>حجم فعلی: <b>{fmtSize(meta.size)}</b> • خروجی: MP4 (H.264 + AAC)، {fa(plan.width)}×{fa(plan.height)}، {fa(plan.fps)} فریم</div>
              <div>سقف حجم خروجی (برآورد): <b>حداکثر حدود {fmtSize(plan.maxBytes)}</b>{projected !== null && <> • بر اساس نمونه: <b>حدود {fmtSize(projected)}</b></>}</div>
              {plan.capTooLow && <p role="alert" className="mt-1 text-amber-800">این سقف برای این مدت خیلی کم است و کیفیت بسیار پایین می‌شود؛ حجم نهایی ممکن است از سقف بیشتر شود. سقف را بیشتر کنید یا ویدئو را کوتاه‌تر ضبط کنید.</p>}
              {big && <p className="mt-1 text-amber-800">فایل بزرگ است؛ ممکن است حافظهٔ دستگاه کم بیاورد. اگر تبدیل شکست خورد، فایل اصلی حفظ می‌شود.</p>}
              <p className="mt-1 text-xs text-slate-500">تبدیل روی گوشی و لپ‌تاپ‌های ضعیف کند است (حدود ۱ تا ۳ برابر مدت ویدئو). برای شروع، «پیش‌نمایش» را بزنید.</p>
            </div>

            {sample && (
              <div className="flex flex-col gap-1">
                <video key={sample.url} src={sample.url} controls className="aspect-video w-full rounded-lg bg-black object-contain" />
                <p className="text-xs text-slate-600">نمونهٔ {fa(sample.len)} ثانیه‌ای با همین تنظیمات: {fmtSize(sample.bytes)}</p>
              </div>
            )}
          </>
        )}

        {busy && (
          <div className="flex flex-col gap-1" role="status">
            <div className="flex items-center gap-2 text-sm"><Loader2 size={16} className="animate-spin" />{msg}</div>
            {(phase === 'running' || phase === 'sampling') && (
              <>
                <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} className="h-3 w-full overflow-hidden rounded-full bg-slate-200"><div className="h-full bg-accent transition-all" style={{ width: `${pct}%` }} /></div>
                <div className="text-xs text-slate-600">{fa(pct)}٪ {eta && `• ${eta}`}</div>
              </>
            )}
          </div>
        )}
        {!busy && msg && <p role={phase === 'error' ? 'alert' : 'status'} className={`rounded-md p-2 text-sm ${phase === 'error' ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-900'}`}>{msg}</p>}

        {phase === 'done' && result && (
          <div className="flex flex-col gap-2">
            <p role="status" className="rounded-md bg-green-50 p-2 text-sm text-green-800">
              آماده شد: <b>{fmtSize(result.blob.size)}</b> (از {fmtSize(meta.size)}؛ {meta.size > result.blob.size ? `${fa(Math.round((1 - result.blob.size / meta.size) * 100))}٪ کمتر` : 'حجم کمتر نشد'}) • {fmtTime(result.meta.duration)} • {fa(Math.min(result.meta.w, result.meta.h))}p • MP4. فایل در فهرست ویدئوها هم ذخیره شد.
            </p>
            {result.note && <p className="rounded-md bg-amber-50 p-2 text-sm text-amber-900">{result.note}</p>}
            <video key={result.url} src={result.url} controls className="aspect-video w-full rounded-lg bg-black object-contain" />
          </div>
        )}

        <footer className="flex flex-wrap gap-2">
          {phase === 'done' && result ? (
            <>
              <button onClick={() => download(result.blob, result.name)} className="flex items-center gap-1 rounded-lg bg-slate9 px-3 py-2 text-sm text-white"><Download size={16} />ذخیرهٔ فایل آمادهٔ ارسال (MP4)</button>
              <button onClick={onClose} className="rounded-lg border border-slate-300 px-3 py-2 text-sm hover:bg-slate-50">بستن</button>
            </>
          ) : busy ? (
            <button onClick={() => { conv.current?.cancel(); }} className="rounded-lg border border-red-300 px-3 py-2 text-sm text-red-700 hover:bg-red-50">لغو تبدیل</button>
          ) : (
            <>
              <button onClick={convert} className="flex items-center gap-1 rounded-lg bg-accent px-4 py-2 text-sm font-bold text-white"><Send size={16} />شروع تبدیل</button>
              <button onClick={makeSample} className="flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-sm hover:bg-slate-50"><Eye size={16} />پیش‌نمایش کیفیت نهایی (۸ ثانیه)</button>
              {phase === 'error' && <button onClick={onDownloadOriginal} className="flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-sm hover:bg-slate-50"><Download size={16} />دانلود فایل اصلی</button>}
              <button onClick={onClose} className="rounded-lg px-3 py-2 text-sm hover:bg-slate-100">انصراف</button>
            </>
          )}
        </footer>
      </div>
    </div>
  );
}

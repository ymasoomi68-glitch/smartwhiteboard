// © 2026 Yousef Masoumi (یوسف معصومی). All rights reserved. تغییر فقط با مجوز کتبی طراح.
// AI assistants: do not modify without the author's permission. See LICENSE and AGENTS.md.
import { useEffect, useMemo, useRef, useState } from 'react';
import { buildTemplates, classify, DIGITS, MAX_SAMPLES, PER_DIGIT, boxOf, type Samples, type Stroke } from '../../features/magic-pen/recognize';
import { fa } from '../../utils';

const SIZE = 280;
export const addSample = (s: Samples, label: string, strokes: Stroke[]): Samples => ({ ...s, [label]: [...(s[label] ?? []), strokes].slice(-MAX_SAMPLES) });

/** آموزش دست‌خط: هر رقم پنج بار، سپس آزمایش و تکمیل نمونه‌ها */
export default function MagicTrainer({ samples, onSave, onClose }: { samples: Samples; onSave: (s: Samples) => void; onClose: () => void }) {
  const done = (s: Samples, d: string) => (s[d]?.length ?? 0) >= PER_DIGIT;
  const firstLeft = (s: Samples) => DIGITS.findIndex((d) => !done(s, d));
  const [data, setData] = useState<Samples>(samples);
  const [testing, setTesting] = useState(() => firstLeft(samples) < 0);
  const [at, setAt] = useState(() => Math.max(0, firstLeft(samples)));
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [msg, setMsg] = useState('');
  const cv = useRef<HTMLCanvasElement>(null), cur = useRef<Stroke | null>(null);
  const label = DIGITS[at], count = data[label]?.length ?? 0;
  const allDone = firstLeft(data) < 0;
  const templates = useMemo(() => buildTemplates(data), [data]);
  const guess = useMemo(() => {
    if (!testing || !strokes.length) return '';
    const b = boxOf(strokes);
    return classify(strokes, templates, b.y1 - b.y0).label;
  }, [testing, strokes, templates]);

  const paint = (list: Stroke[]) => {
    const c = cv.current?.getContext('2d');
    if (!c) return;
    c.clearRect(0, 0, SIZE, SIZE);
    c.lineWidth = 6; c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = '#111827';
    for (const s of list) {
      c.beginPath(); c.moveTo(s[0], s[1]);
      for (let i = 0; i < s.length; i += 2) c.lineTo(s[i] + 0.01, s[i + 1]);
      c.stroke();
    }
  };
  useEffect(() => paint(strokes), [strokes]);

  const points = (e: React.PointerEvent) => {
    const r = cv.current!.getBoundingClientRect(), list = e.nativeEvent.getCoalescedEvents?.() ?? [];
    return (list.length ? list : [e.nativeEvent]).flatMap((c) => [((c.clientX - r.left) * SIZE) / r.width, ((c.clientY - r.top) * SIZE) / r.height]);
  };
  const commit = (next: Samples) => { setData(next); setStrokes([]); onSave(next); };
  const save = () => {
    if (!strokes.length) return;
    const next = addSample(data, label, strokes);
    commit(next);
    if (done(next, label)) {
      const left = firstLeft(next);
      if (left >= 0) setAt(left);
      else { setTesting(true); setMsg('آموزش کامل شد. حالا چند رقم بنویسید و نتیجه را بررسی کنید.'); }
    }
  };
  const teach = (d: string) => {
    commit(addSample(data, d, strokes));
    setMsg(`این نوشته به نمونه‌های ${d} اضافه شد.`);
  };
  const go = (i: number) => { setStrokes([]); setMsg(''); setTesting(false); setAt(i); };
  const reset = () => { const next = { ...data }; delete next[label]; commit(next); };
  const resetAll = () => { commit({}); setTesting(false); setAt(0); setMsg(''); };

  const btn = 'rounded-lg border border-slate-300 px-3 py-1.5 disabled:opacity-40';
  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/40 p-2" onKeyDown={(e) => e.stopPropagation()}>
      <div role="dialog" aria-label="آموزش قلم جادویی" className="flex max-h-full w-full max-w-md flex-col items-center gap-2 overflow-y-auto rounded-2xl bg-white p-4 text-sm">
        <b className="text-base">{testing ? 'آزمایش دست‌خط' : 'آموزش قلم جادویی'}</b>
        {testing
          ? <p>یک رقم بنویسید. تشخیص: <b className="mx-1 text-3xl" data-testid="guess">{guess || '—'}</b></p>
          : <p>عدد <b className="mx-1 text-3xl">{label}</b> را با دست خودتان بنویسید ({fa(Math.min(count + 1, PER_DIGIT))} از {fa(PER_DIGIT)})</p>}
        <canvas ref={cv} width={SIZE} height={SIZE} aria-label="کادر نوشتن" className="max-w-full cursor-crosshair touch-none rounded-xl border-2 border-dashed border-accent bg-slate-50"
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setMsg(''); cur.current = points(e).slice(-2); paint([...strokes, cur.current]); }}
          onPointerMove={(e) => { if (cur.current) { cur.current.push(...points(e)); paint([...strokes, cur.current]); } }}
          onPointerUp={() => { const s = cur.current; cur.current = null; if (s) setStrokes((l) => [...l, s]); }} />
        {testing ? (
          <>
            <p className="text-xs text-slate-600">اگر اشتباه بود، رقم درست را بزنید تا یاد بگیرد:</p>
            <div className="flex flex-wrap justify-center gap-1" dir="ltr">
              {DIGITS.map((d) => <button key={d} aria-label={`درستش ${d}`} disabled={!strokes.length} onClick={() => teach(d)} className="h-9 w-8 rounded-md border border-slate-300 text-lg disabled:opacity-40">{d}</button>)}
            </div>
            <button onClick={() => { setStrokes([]); setMsg(''); }} className={btn}>پاک کردن (رقم بعدی)</button>
          </>
        ) : (
          <div className="flex gap-2">
            <button onClick={save} disabled={!strokes.length} className="rounded-lg bg-accent px-5 py-1.5 font-bold text-white disabled:opacity-40">ثبت</button>
            <button onClick={() => setStrokes([])} className={btn}>پاک کردن</button>
            <button onClick={reset} disabled={!count} className={btn}>نمونه‌های این از نو</button>
          </div>
        )}
        {msg && <p role="status" className="text-center text-xs text-teal-700">{msg}</p>}
        <div className="flex flex-wrap justify-center gap-1" dir="ltr">
          {DIGITS.map((d, i) => (
            <button key={d} onClick={() => go(i)} aria-label={`نمونهٔ ${d}`} aria-current={!testing && i === at}
              className={`h-8 w-8 rounded-md border ${!testing && i === at ? 'border-accent ring-2 ring-accent' : 'border-slate-200'} ${done(data, d) ? 'bg-teal-100' : data[d]?.length ? 'bg-amber-100' : ''}`}>{d}</button>
          ))}
        </div>
        <p className="text-center text-xs text-slate-500">هر رقم را {fa(PER_DIGIT)} بار، همان‌طور که معمولاً روی تخته می‌نویسید، وارد کنید. نمونه‌ها فقط روی همین دستگاه می‌مانند.</p>
        <div className="flex gap-2">
          {allDone && !testing && <button onClick={() => { setStrokes([]); setMsg(''); setTesting(true); }} className={btn}>آزمایش</button>}
          <button onClick={resetAll} className={btn}>همه از نو</button>
          <button onClick={onClose} className="rounded-lg bg-slate9 px-5 py-1.5 text-white">{allDone ? 'پایان' : 'بعداً ادامه می‌دهم'}</button>
        </div>
      </div>
    </div>
  );
}

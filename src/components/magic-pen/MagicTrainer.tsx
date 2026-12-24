import { useEffect, useRef, useState } from 'react';
import { DIGITS, SYMBOLS, type Samples, type Stroke } from '../../features/magic-pen/recognize';
import { fa } from '../../utils';

export const PER_SYMBOL = 3;
const SIZE = 280;
const NAMES: Record<string, string> = { '+': 'جمع', '−': 'منها', '×': 'ضرب', '÷': 'تقسیم', '=': 'مساوی', '<': 'کوچک‌تر', '>': 'بزرگ‌تر', '(': 'پرانتز باز (چپ)', ')': 'پرانتز بسته (راست)', '/': 'ممیز' };

/** آموزش دست‌خط: هر رقم سه بار؛ علامت‌ها اختیاری */
export default function MagicTrainer({ samples, onSave, onClose }: { samples: Samples; onSave: (s: Samples) => void; onClose: () => void }) {
  const all = [...DIGITS, ...SYMBOLS];
  const [data, setData] = useState<Samples>(samples);
  const [at, setAt] = useState(() => Math.max(0, DIGITS.findIndex((d) => (samples[d]?.length ?? 0) < PER_SYMBOL)));
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const cv = useRef<HTMLCanvasElement>(null), cur = useRef<Stroke | null>(null);
  const label = all[at], count = data[label]?.length ?? 0;
  const digitsDone = DIGITS.every((d) => (data[d]?.length ?? 0) >= 1);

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

  const pos = (e: React.PointerEvent) => { const r = cv.current!.getBoundingClientRect(); return [((e.clientX - r.left) * SIZE) / r.width, ((e.clientY - r.top) * SIZE) / r.height]; };
  const save = () => {
    if (!strokes.length) return;
    const list = [...(data[label] ?? []), strokes].slice(-PER_SYMBOL);
    const next = { ...data, [label]: list };
    setData(next); setStrokes([]); onSave(next);
    if (list.length >= PER_SYMBOL && at < all.length - 1) setAt(at + 1);
  };
  const go = (i: number) => { setStrokes([]); setAt(i); };
  const reset = () => { const next = { ...data }; delete next[label]; setData(next); setStrokes([]); onSave(next); };

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/40 p-2" onKeyDown={(e) => e.stopPropagation()}>
      <div role="dialog" aria-label="آموزش قلم جادویی" className="flex max-h-full w-full max-w-md flex-col items-center gap-2 overflow-y-auto rounded-2xl bg-white p-4 text-sm">
        <b className="text-base">آموزش قلم جادویی</b>
        <p>{DIGITS.includes(label) ? 'عدد' : `علامت ${NAMES[label]}`} <b className="mx-1 text-3xl" dir="ltr">{label}</b> را با دست خودتان بنویسید ({fa(Math.min(count + 1, PER_SYMBOL))} از {fa(PER_SYMBOL)})</p>
        <canvas ref={cv} width={SIZE} height={SIZE} aria-label="کادر نوشتن" className="max-w-full cursor-crosshair touch-none rounded-xl border-2 border-dashed border-accent bg-slate-50"
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); cur.current = pos(e); paint([...strokes, cur.current]); }}
          onPointerMove={(e) => { if (cur.current) { cur.current.push(...pos(e)); paint([...strokes, cur.current]); } }}
          onPointerUp={() => { const s = cur.current; cur.current = null; if (s) setStrokes((l) => [...l, s]); }} />
        <div className="flex gap-2">
          <button onClick={save} disabled={!strokes.length} className="rounded-lg bg-accent px-5 py-1.5 font-bold text-white disabled:opacity-40">ثبت</button>
          <button onClick={() => setStrokes([])} className="rounded-lg border border-slate-300 px-3 py-1.5">پاک کردن</button>
          <button onClick={reset} disabled={!count} className="rounded-lg border border-slate-300 px-3 py-1.5 disabled:opacity-40">نمونه‌های این از نو</button>
        </div>
        <div className="flex flex-wrap justify-center gap-1" dir="ltr">
          {all.map((l, i) => (
            <button key={l} onClick={() => go(i)} aria-label={`نمونهٔ ${l}`} aria-current={i === at}
              className={`h-8 w-8 rounded-md border ${i === at ? 'border-accent ring-2 ring-accent' : 'border-slate-200'} ${(data[l]?.length ?? 0) >= PER_SYMBOL ? 'bg-teal-100' : data[l]?.length ? 'bg-amber-100' : ''}`}>{l}</button>
          ))}
        </div>
        <p className="text-center text-xs text-slate-500">رقم‌ها لازم‌اند. علامت‌ها اختیاری‌اند و بدون نمونه هم شناخته می‌شوند. نمونه‌ها فقط روی همین دستگاه می‌مانند.</p>
        <button onClick={onClose} className="rounded-lg bg-slate9 px-5 py-1.5 text-white">{digitsDone ? 'پایان' : 'بعداً ادامه می‌دهم'}</button>
      </div>
    </div>
  );
}

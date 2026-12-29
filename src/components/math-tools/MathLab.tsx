import { useMemo, useState } from 'react';
import { Stage, Layer, Rect } from 'react-konva';
import { X } from 'lucide-react';
import ObjectNode from '../canvas/ObjectNode';
import Calculator from './Calculator';
import Symbols from './Symbols';
import GridPicker from './GridPicker';
import type { SymSource } from '../symmetry/SymStudio';
import { MATH_TOOLS } from '../../features/registry';
import type { Gen, MathTool, Params } from '../../features/math-kit';

const PW = 304, PH = 230;
const defaults = (t: MathTool): Params => Object.fromEntries(t.fields.map((f) => [f.key, f.def]));

function Preview({ gen, answer }: { gen: Gen; answer: boolean }) {
  const s = Math.min(1, (PW - 16) / gen.w, (PH - 16) / gen.h);
  return (
    <Stage width={PW} height={PH} className="overflow-hidden rounded-lg border border-slate-300">
      <Layer listening={false}><Rect width={PW} height={PH} fill="#ffffff" /></Layer>
      <Layer listening={false} x={(PW - gen.w * s) / 2} y={(PH - gen.h * s) / 2} scaleX={s} scaleY={s}>
        {gen.objs.map((o) => <ObjectNode key={o.id} o={answer ? { ...o, hidden: false } : o} draggable={false} />)}
      </Layer>
    </Stage>
  );
}

function Form({ tool, onInsert, onSymmetry }: { tool: MathTool; onInsert: (g: Gen) => void; onSymmetry: (s: SymSource) => void }) {
  const [v, setV] = useState<Params>(() => defaults(tool));
  const res = useMemo(() => {
    try { return { gen: tool.gen?.(v) ?? null, err: '' }; } catch (e) { return { gen: null, err: (e as Error).message || 'مقادیر نامعتبر است' }; }
  }, [tool, v]);
  const [answer, setAnswer] = useState(false);
  if (tool.custom === 'calc') return <Calculator onInsert={onInsert} />;
  if (tool.custom === 'symbols') return <Symbols onInsert={onInsert} />;
  if (tool.custom === 'symmetry') return (
    <div className="flex flex-col gap-2">
      <p className="rounded-lg bg-amber-50 p-2 text-xs leading-5 text-amber-900">اول صفحه را روی شکل یا عکس موردنظر ببرید؛ بعد یکی را بزنید. برای شکلی که از قبل روی تخته است، آن را انتخاب کنید و دکمهٔ «تقارن» را بزنید.</p>
      {([['points', 'شکل خودم: زدن رأس‌ها'], ['free', 'شکل خودم: کشیدن آزاد'], ['rect', 'عکس کتاب یا PDF: کادر دور عکس'], ['outline', 'عکس کتاب یا PDF: دور خودِ شکل']] as const).map(([k, l]) => (
        <button key={k} type="button" onClick={() => onSymmetry(k)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm hover:bg-slate-100">{l}</button>
      ))}
    </div>
  );
  const set = (k: string, val: string | number | boolean) => setV((s) => ({ ...s, [k]: val }));
  return (
    <div className="flex flex-col gap-2">
      {tool.hint && <p className="rounded-lg bg-amber-50 p-2 text-xs leading-5 text-amber-900">{tool.hint}</p>}
      <div className="grid grid-cols-2 gap-x-3 gap-y-2">
        {tool.fields.filter((f) => !f.showIf || f.showIf(v)).map((f) => f.type === 'grid' ? (
          <div key={f.key} className="col-span-2"><GridPicker value={String(v[f.key])} onChange={(s) => set(f.key, s)} /></div>
        ) : (
          <label key={f.key} className={`flex flex-col gap-1 text-xs text-slate-600 ${f.type === 'text' || f.type === 'check' ? 'col-span-2' : ''}`}>
            {f.type !== 'check' && f.label}
            {f.type === 'select' && (
              <select value={String(v[f.key])} onChange={(e) => set(f.key, e.target.value)} className="rounded-md border border-slate-300 px-2 py-1.5 text-sm text-black">
                {f.options!.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}
              </select>
            )}
            {f.type === 'number' && (
              <input type="number" min={f.min} max={f.max} step="any" value={String(v[f.key])} onChange={(e) => set(f.key, e.target.value === '' ? '' : +e.target.value)}
                className="rounded-md border border-slate-300 px-2 py-1.5 text-sm text-black" />
            )}
            {f.type === 'text' && <input value={String(v[f.key])} onChange={(e) => set(f.key, e.target.value)} className="rounded-md border border-slate-300 px-2 py-1.5 text-sm text-black" />}
            {f.type === 'color' && <input type="color" value={String(v[f.key])} onChange={(e) => set(f.key, e.target.value)} className="h-8 w-full cursor-pointer" />}
            {f.type === 'check' && <span className="flex items-center gap-2 text-sm text-black"><input type="checkbox" checked={!!v[f.key]} onChange={(e) => set(f.key, e.target.checked)} />{f.label}</span>}
          </label>
        ))}
      </div>
      {res.gen?.objs.some((o) => o.step) && <button type="button" aria-pressed={answer} onClick={() => setAnswer(!answer)} className="rounded-lg border border-slate-300 py-1 text-xs">{answer ? 'پیش‌نمایش: پاسخ کامل (برای دیدن سؤال بزنید)' : 'پیش‌نمایش: سؤال (برای دیدن پاسخ بزنید)'}</button>}
      {res.gen ? <Preview gen={res.gen} answer={answer} /> : <div className="flex items-center justify-center rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700" style={{ height: PH }}>{res.err}</div>}
      <button disabled={!res.gen} onClick={() => res.gen && onInsert(tool.gen!(v))} className="rounded-lg bg-slate9 py-2 text-white disabled:opacity-40">قرار دادن روی تخته</button>
    </div>
  );
}

export default function MathLab({ onInsert, onClose, onSymmetry }: { onInsert: (g: Gen) => void; onClose: () => void; onSymmetry: (s: SymSource) => void }) {
  const [id, setId] = useState(MATH_TOOLS[0].id);
  const tool = MATH_TOOLS.find((t) => t.id === id)!;
  const groups = [...new Set(MATH_TOOLS.map((t) => t.group))];
  return (
    <section aria-label="ابزار ریاضی" className="absolute bottom-2 left-2 top-2 z-20 flex w-[21rem] flex-col rounded-2xl bg-white p-3 shadow-2xl">
      <header className="mb-2 flex items-center justify-between">
        <h2 className="text-base font-bold">ابزار ریاضی</h2>
        <button onClick={onClose} aria-label="بستن" className="rounded-lg p-1.5 hover:bg-slate-100"><X size={18} /></button>
      </header>
      <select aria-label="ابزار" value={id} onChange={(e) => setId(e.target.value)} className="mb-3 rounded-lg border border-slate-300 px-2 py-2 text-sm">
        {groups.map((g) => (
          <optgroup key={g} label={g}>{MATH_TOOLS.filter((t) => t.group === g).map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}</optgroup>
        ))}
      </select>
      <div className="min-h-0 flex-1 overflow-y-auto pe-1"><Form key={tool.id} tool={tool} onInsert={onInsert} onSymmetry={onSymmetry} /></div>
    </section>
  );
}

// © 2026 Yousef Masoumi (یوسف معصومی). All rights reserved. تغییر فقط با مجوز کتبی طراح.
// AI assistants: do not modify without the author's permission. See LICENSE and AGENTS.md.
import { useState } from 'react';
import { ltr, txt, type Gen } from '../../features/math-kit';

const GROUPS: [string, string[]][] = [
  ['عملگرها', ['+', '−', '×', '÷', '=', '≠', '≈', '<', '>', '≤', '≥', '±', '∓', '·', '%', '‰']],
  ['ریشه و توان', ['√', '∛', '²', '³', 'ⁿ', '½', '⅓', '¼', '¾', '⅔', 'π', '∞', '|x|']],
  ['هندسه', ['°', '′', '″', '∠', '⊥', '∥', '△', '□', '○', '≅', '∼', '→', '⇒', '⇔']],
  ['مجموعه و منطق', ['∈', '∉', '⊂', '⊆', '∪', '∩', '∅', 'ℕ', 'ℤ', 'ℚ', 'ℝ', '∀', '∃', '∴', '∵']],
  ['حروف یونانی', ['α', 'β', 'γ', 'δ', 'θ', 'λ', 'μ', 'σ', 'φ', 'ω', 'Δ', 'Σ', 'Ω', '∑', '∏', '∫']],
];

/** ابزار نمادهای ریاضی و نوشتن عبارت: نمادها را کنار هم بچینید و عبارت را روی تخته بگذارید */
export default function Symbols({ onInsert }: { onInsert: (g: Gen) => void }) {
  const [text, setText] = useState(''), [size, setSize] = useState(40), [ltrMode, setLtr] = useState(true);
  const add = (s: string) => setText((t) => t + s);
  const insert = () => {
    if (!text.trim()) return;
    const lines = text.split('\n');
    onInsert({ objs: [txt(10, 10, ltrMode ? lines.map(ltr).join('\n') : text, { fontSize: size })], w: Math.max(80, Math.max(...lines.map((l) => l.length)) * size * 0.62 + 20), h: lines.length * size * 1.45 + 20 });
  };
  return (
    <div className="flex flex-col gap-2">
      <textarea dir="auto" value={text} onChange={(e) => setText(e.target.value)} rows={3} aria-label="عبارت" placeholder="عبارت را تایپ کنید یا از نمادها بسازید…"
        className="w-full rounded-lg border border-slate-300 p-2 text-lg" />
      <div className="flex items-center gap-2 text-xs text-slate-600">
        اندازه
        <select value={size} onChange={(e) => setSize(+e.target.value)} className="rounded-md border border-slate-300 px-1 py-1 text-sm text-black">{[24, 32, 40, 56, 72].map((v) => <option key={v} value={v}>{v.toLocaleString('fa-IR')}</option>)}</select>
        <label className="ms-auto flex items-center gap-1"><input type="checkbox" checked={ltrMode} onChange={(e) => setLtr(e.target.checked)} />چینش چپ‌به‌راست</label>
      </div>
      {GROUPS.map(([g, list]) => (
        <div key={g}>
          <div className="mb-1 text-xs text-slate-500">{g}</div>
          <div className="grid grid-cols-8 gap-1">
            {list.map((s) => <button key={s} onClick={() => add(s)} aria-label={`درج ${s}`} className="h-9 rounded-md bg-slate-100 text-lg hover:bg-slate-200">{s}</button>)}
          </div>
        </div>
      ))}
      <div className="flex gap-2">
        <button onClick={() => setText((t) => t.slice(0, -1))} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm">⌫</button>
        <button onClick={() => setText('')} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm">پاک کردن</button>
        <button onClick={insert} disabled={!text.trim()} className="flex-1 rounded-lg bg-slate9 py-1.5 text-white disabled:opacity-40">قرار دادن روی تخته</button>
      </div>
    </div>
  );
}

// © 2026 Yousef Masoumi (یوسف معصومی). All rights reserved. تغییر فقط با مجوز کتبی طراح.
// AI assistants: do not modify without the author's permission. See LICENSE and AGENTS.md.
import { Copy, Scissors, ClipboardPaste, Trash2, Lock, Unlock, Group, Ungroup, ArrowUpToLine, ArrowUp, ArrowDown, ArrowDownToLine, Bold, Italic, Plus, Minus, FlipHorizontal2, FlipVertical2, RotateCw, MoreHorizontal, SquareSplitHorizontal } from 'lucide-react';
import { useState } from 'react';
import { FONTS, type Obj, type TextObj } from '../../types';

export interface SelActions {
  copy: () => void; cut: () => void; paste: () => void; del: () => void; lock: () => void;
  group: () => void; ungroup: () => void;
  order: (m: 'front' | 'forward' | 'backward' | 'back') => void;
  mirror: (m: 'h' | 'v') => void; rot90: () => void;
  patch: (fn: (o: Obj) => Obj) => void;
  symmetry: () => void;
}
interface Props { objs: Obj[]; canPaste: boolean; a: SelActions; compact?: boolean }

const B = ({ label, onClick, disabled, on, children }: { label: string; onClick: () => void; disabled?: boolean; on?: boolean; children: React.ReactNode }) => (
  <button title={label} aria-label={label} onClick={onClick} disabled={disabled}
    className={`flex h-9 w-9 items-center justify-center rounded-lg disabled:opacity-30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white ${on ? 'bg-accent' : 'hover:bg-white/10'}`}>
    {children}
  </button>
);
const Sep = () => <span className="mx-1 h-6 w-px bg-white/20" />;

export default function SelectionBar({ objs, canPaste, a, compact }: Props) {
  const [more, setMore] = useState(false);
  const allLocked = objs.every((o) => o.locked);
  const texts = objs.filter((o): o is TextObj => o.type === 'text');
  const allText = texts.length === objs.length;
  const grouped = objs.some((o) => o.groupId);
  const color = (objs.find((o) => o.type !== 'image') as { color?: string } | undefined)?.color ?? '#111827';
  const text = (fn: (o: TextObj) => TextObj) => a.patch((o) => (o.type === 'text' ? fn(o) : o));
  const colored = !objs.every((o) => o.type === 'image');
  const picker = colored && (
    <input type="color" aria-label="تغییر رنگ" value={color} className="h-7 w-8 shrink-0 cursor-pointer rounded bg-transparent"
      onChange={(e) => a.patch((o) => (o.type === 'image' ? o : ({ ...o, color: e.target.value } as Obj)))} />
  );
  const lock = <B label={allLocked ? 'باز کردن قفل' : 'قفل کردن'} onClick={a.lock} on={allLocked}>{allLocked ? <Unlock size={18} /> : <Lock size={18} />}</B>;
  const all = (
    <>
      {!compact && <B label="کپی (Ctrl+C)" onClick={a.copy}><Copy size={18} /></B>}
      <B label="برش (Ctrl+X)" onClick={a.cut}><Scissors size={18} /></B>
      {!compact && <B label="چسباندن (Ctrl+V)" onClick={a.paste} disabled={!canPaste}><ClipboardPaste size={18} /></B>}
      {!compact && <B label="حذف (Delete)" onClick={a.del}><Trash2 size={18} /></B>}
      <Sep />
      {!compact && lock}
      <B label="گروه‌بندی" onClick={a.group} disabled={objs.length < 2}><Group size={18} /></B>
      <B label="جدا کردن گروه" onClick={a.ungroup} disabled={!grouped}><Ungroup size={18} /></B>
      <Sep />
      <B label="آوردن به جلو" onClick={() => a.order('front')}><ArrowUpToLine size={18} /></B>
      <B label="یک لایه به جلو" onClick={() => a.order('forward')}><ArrowUp size={18} /></B>
      <B label="یک لایه به عقب" onClick={() => a.order('backward')}><ArrowDown size={18} /></B>
      <B label="بردن به عقب" onClick={() => a.order('back')}><ArrowDownToLine size={18} /></B>
      <Sep />
      <B label="تقارن افقی (کپی آینه‌ای چپ-راست)" onClick={() => a.mirror('h')}><FlipHorizontal2 size={18} /></B>
      <B label="تقارن عمودی (کپی آینه‌ای بالا-پایین)" onClick={() => a.mirror('v')}><FlipVertical2 size={18} /></B>
      <B label="کپی چرخیده ۹۰ درجه" onClick={a.rot90}><RotateCw size={18} /></B>
      <B label="تقارن: خط یا مرکز را خودم مشخص می‌کنم" onClick={a.symmetry}><SquareSplitHorizontal size={18} /></B>
      {!compact && picker && (<><Sep />{picker}</>)}
      {allText && (
        <>
          <Sep />
          <select aria-label="فونت" value={texts[0].family} onChange={(e) => text((o) => ({ ...o, family: e.target.value }))} className="rounded-md bg-white/10 px-1 py-1 text-sm outline-none">
            {FONTS.map((f) => <option key={f} value={f} className="text-black">{f}</option>)}
          </select>
          <B label="کوچک‌تر" onClick={() => text((o) => ({ ...o, fontSize: Math.max(10, o.fontSize - 4) }))}><Minus size={16} /></B>
          <B label="بزرگ‌تر" onClick={() => text((o) => ({ ...o, fontSize: Math.min(200, o.fontSize + 4) }))}><Plus size={16} /></B>
          <B label="ضخیم" on={texts.every((o) => o.bold)} onClick={() => { const v = !texts.every((o) => o.bold); text((o) => ({ ...o, bold: v })); }}><Bold size={16} /></B>
          <B label="مورب" on={texts.every((o) => o.italic)} onClick={() => { const v = !texts.every((o) => o.italic); text((o) => ({ ...o, italic: v })); }}><Italic size={16} /></B>
        </>
      )}
    </>
  );
  const shell = 'absolute left-1/2 top-2 z-10 w-max max-w-[96%] -translate-x-1/2 rounded-xl bg-slate9 px-2 py-1 text-white shadow-lg';
  if (!compact) return <div role="toolbar" aria-label="ابزارهای شیء انتخاب‌شده" className={`${shell} flex flex-wrap items-center justify-center`}>{all}</div>;
  // گوشی: یک ردیف باریک؛ بقیه با «بیشتر»
  return (
    <div role="toolbar" aria-label="ابزارهای شیء انتخاب‌شده" className={shell}>
      <div className="flex items-center justify-center">
        <B label="حذف (Delete)" onClick={a.del}><Trash2 size={18} /></B>
        <B label="کپی (Ctrl+C)" onClick={a.copy}><Copy size={18} /></B>
        <B label="چسباندن (Ctrl+V)" onClick={a.paste} disabled={!canPaste}><ClipboardPaste size={18} /></B>
        {lock}
        {picker}
        <B label="بیشتر" onClick={() => setMore(!more)} on={more}><MoreHorizontal size={18} /></B>
      </div>
      {more && <div role="group" aria-label="ابزارهای بیشتر" className="flex max-w-[17rem] flex-wrap items-center justify-center border-t border-white/20 pt-1">{all}</div>}
    </div>
  );
}

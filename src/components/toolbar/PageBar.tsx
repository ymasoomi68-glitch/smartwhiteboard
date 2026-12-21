import { ChevronRight, ChevronLeft, ChevronsRight, ChevronsLeft, Plus, Copy, Trash2, Pencil, ZoomIn, ZoomOut } from 'lucide-react';
import { BG_LABELS, type Bg, type Page } from '../../types';
import { fa } from '../../utils';

interface Props {
  pages: Page[];
  current: number;
  go: (i: number) => void;
  add: () => void;
  dup: () => void;
  del: () => void;
  rename: () => void;
  move: (d: -1 | 1) => void;
  setBg: (b: Bg) => void;
  zoom: number;
  zoomBy: (f: number) => void;
  resetZoom: () => void;
}

const B = ({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) => (
  <button
    title={label} aria-label={label} onClick={onClick} disabled={disabled}
    className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-white/10 disabled:opacity-30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
  >
    {children}
  </button>
);

export default function PageBar(p: Props) {
  const page = p.pages[p.current];
  return (
    <footer className="flex min-h-12 w-full max-w-full shrink-0 flex-wrap items-center gap-1 bg-slate9 px-3 text-sm text-white">
      <B label="صفحهٔ قبل" onClick={() => p.go(p.current - 1)} disabled={p.current === 0}><ChevronRight size={20} /></B>
      <span className="min-w-28 text-center" title={page.name}>
        {page.name} <span className="text-white/60">({fa(p.current + 1)} از {fa(p.pages.length)})</span>
      </span>
      <B label="صفحهٔ بعد" onClick={() => p.go(p.current + 1)} disabled={p.current === p.pages.length - 1}><ChevronLeft size={20} /></B>
      <B label="افزودن صفحه" onClick={p.add}><Plus size={20} /></B>
      <B label="تکثیر صفحه" onClick={p.dup}><Copy size={18} /></B>
      <B label="تغییر نام صفحه" onClick={p.rename}><Pencil size={18} /></B>
      <B label="انتقال صفحه به قبل" onClick={() => p.move(-1)} disabled={p.current === 0}><ChevronsRight size={18} /></B>
      <B label="انتقال صفحه به بعد" onClick={() => p.move(1)} disabled={p.current === p.pages.length - 1}><ChevronsLeft size={18} /></B>
      <B label="حذف صفحه" onClick={p.del} disabled={p.pages.length === 1}><Trash2 size={18} /></B>
      <select
        aria-label="پس‌زمینه" value={page.bg} onChange={(e) => p.setBg(e.target.value as Bg)} disabled={!!page.pdf}
        className="ms-3 rounded-md bg-white/10 px-2 py-1 text-sm outline-none disabled:opacity-40"
      >
        {(Object.keys(BG_LABELS) as Bg[]).filter((b) => b !== 'pdf' || page.pdf).map((b) => (
          <option key={b} value={b} className="text-black">{BG_LABELS[b]}</option>
        ))}
      </select>
      <div className="ms-auto flex items-center gap-1">
        <B label="کوچک‌نمایی" onClick={() => p.zoomBy(1 / 1.2)}><ZoomOut size={20} /></B>
        <button onClick={p.resetZoom} title="بازنشانی بزرگ‌نمایی" className="w-14 rounded-lg py-1 text-center hover:bg-white/10">
          {fa(Math.round(p.zoom * 100))}٪
        </button>
        <B label="بزرگ‌نمایی" onClick={() => p.zoomBy(1.2)}><ZoomIn size={20} /></B>
      </div>
    </footer>
  );
}

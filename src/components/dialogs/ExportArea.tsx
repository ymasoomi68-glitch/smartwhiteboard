import { useEffect, useRef, useState } from 'react';

export interface Area { x: number; y: number; width: number; height: number }

interface Props {
  /** null یعنی کل صفحه (آنچه دیده می‌شود)؛ مختصات نسبت به تخته */
  onSave: (a: Area | null) => void;
  onClose: () => void;
  target: () => HTMLElement | undefined;
}

const MIN = 10;

/** انتخاب بخشی از تخته با کشیدن، برای ذخیره به‌صورت تصویر */
export default function ExportArea({ onSave, onClose, target }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const from = useRef<{ x: number; y: number } | null>(null);
  const [rect, setRect] = useState<Area | null>(null);
  const [dragging, setDragging] = useState(false);

  // تا این پنجره باز است کلیدها به تخته نمی‌رسند؛ Esc انصراف است
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Tab' || e.key === 'Enter' || e.key === ' ') return;
      e.stopImmediatePropagation();
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [onClose]);

  const point = (e: React.PointerEvent) => {
    const r = root.current!.getBoundingClientRect();
    return { x: Math.min(r.width, Math.max(0, e.clientX - r.left)), y: Math.min(r.height, Math.max(0, e.clientY - r.top)) };
  };
  const span = (a: { x: number; y: number }, b: { x: number; y: number }): Area => ({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width: Math.abs(a.x - b.x), height: Math.abs(a.y - b.y) });
  const save = (a: Area | null) => {
    if (!a) return onSave(null);
    // مختصاتِ این لایه به مختصاتِ خودِ تخته برگردانده می‌شود
    const me = root.current!.getBoundingClientRect(), st = target()?.getBoundingClientRect();
    onSave({ ...a, x: a.x + me.left - (st?.left ?? me.left), y: a.y + me.top - (st?.top ?? me.top) });
  };
  const btn = 'rounded-lg px-3 py-2 text-sm';

  return (
    <div ref={root} role="dialog" aria-modal="true" aria-label="ذخیرهٔ تصویر" className="absolute inset-0 z-40 cursor-crosshair select-none overflow-hidden" style={{ touchAction: 'none' }}
      onPointerDown={(e) => {
        if ((e.target as Element).closest('[data-bar]') || e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        from.current = point(e); setRect(null); setDragging(true);
      }}
      onPointerMove={(e) => { if (from.current) setRect(span(from.current, point(e))); }}
      onPointerUp={(e) => {
        if (!from.current) return;
        const r = span(from.current, point(e));
        from.current = null; setDragging(false);
        setRect(r.width >= MIN && r.height >= MIN ? r : null);
      }}
      onPointerCancel={() => { from.current = null; setDragging(false); setRect(null); }}
    >
      {rect
        ? <div data-area className="pointer-events-none absolute border-2 border-dashed border-teal-600" style={{ left: rect.x, top: rect.y, width: rect.width, height: rect.height, boxShadow: '0 0 0 9999px rgba(15,23,42,.45)' }} />
        : <div className="pointer-events-none absolute inset-0 bg-slate-900/20" />}
      <div data-bar className="absolute inset-x-2 top-2 mx-auto flex w-fit max-w-full cursor-default flex-wrap items-center justify-center gap-2 rounded-2xl bg-slate-800 p-2 text-white shadow-xl" style={{ visibility: dragging ? 'hidden' : 'visible' }}>
        <span className="px-1 text-sm">{rect ? 'برای تغییر، دوباره بکشید' : 'بخش دلخواه را با کشیدن انتخاب کنید'}</span>
        {rect && <button type="button" className={`${btn} bg-teal-600`} onClick={() => save(rect)}>دانلود این بخش</button>}
        <button type="button" className={`${btn} ${rect ? 'bg-slate-600' : 'bg-teal-600'}`} onClick={() => save(null)}>کل صفحه</button>
        <button type="button" className={`${btn} bg-slate-600`} onClick={onClose}>انصراف</button>
      </div>
    </div>
  );
}

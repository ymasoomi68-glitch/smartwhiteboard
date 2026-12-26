import { useEffect, useRef, useState } from 'react';
import Konva from 'konva';
import { localizeDigits, textDir } from '../../utils/text';

interface Props {
  left: number; top: number; width?: number; height?: number; fontSize: number;
  family: string; bold: boolean; italic: boolean; color: string;
  single?: boolean; center?: boolean; value: string; onDone: (v: string) => void;
  /** لبهٔ راست ثابت (برای متن فارسیِ آزاد) */
  right?: number;
}

/** عرض طبیعی متن، همان‌طور که روی تخته رسم می‌شود */
export function measureText(text: string, fontSize: number, family: string, bold: boolean, italic: boolean) {
  const t = new Konva.Text({ text, fontSize, lineHeight: 1.4, fontFamily: `${family}, Vazirmatn, sans-serif`, fontStyle: [italic ? 'italic' : '', bold ? 'bold' : ''].filter(Boolean).join(' ') || 'normal' });
  const w = Math.ceil(t.width()) + 2;
  t.destroy();
  return w;
}

/** ویرایشگر متن روی بوم؛ Esc یا کلیک بیرون = پایان ویرایش */
export default function TextEditor(p: Props) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const done = useRef(false);
  const [v, setV] = useState(p.value);
  useEffect(() => { ref.current?.focus(); ref.current?.select(); }, []);
  // همیشه آخرین متن و آخرین سبک (شنونده‌های سند یک بار بسته می‌شوند)
  const latest = useRef({ v, onDone: p.onDone }); latest.current = { v, onDone: p.onDone };
  const finish = () => { if (!done.current) { done.current = true; latest.current.onDone(latest.current.v); } };
  // کار با نوار گزینه‌ها (فونت، اندازه، رنگ) ویرایش را نمی‌بندد؛ بعدش مکان‌نما به متن برمی‌گردد
  useEffect(() => {
    const inBar = (t: EventTarget | null) => t instanceof Element && !!t.closest('[data-keep-editing]');
    const back = () => setTimeout(() => { if (!done.current) ref.current?.focus(); }, 0);
    const down = (e: PointerEvent) => { if (e.target !== ref.current && !inBar(e.target)) finish(); };
    const up = (e: PointerEvent) => { const t = e.target as Element; if (inBar(t) && !t.closest('select, input[type=color]')) back(); };
    const change = (e: Event) => { if (inBar(e.target) && (e.target as Element).closest('select, input[type=color]')) back(); };
    document.addEventListener('pointerdown', down, true); document.addEventListener('pointerup', up, true); document.addEventListener('change', change, true);
    return () => { document.removeEventListener('pointerdown', down, true); document.removeEventListener('pointerup', up, true); document.removeEventListener('change', change, true); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const dir = textDir(v);
  const free = p.width === undefined;
  const width = free ? Math.max(p.fontSize * 1.5, measureText(v, p.fontSize, p.family, p.bold, p.italic) + 8) : p.width;
  const rows = v.split('\n').length;
  return (
    <textarea
      ref={ref} dir={dir} value={v} aria-label="ویرایش متن" spellCheck={false}
      onChange={(e) => {
        const el = e.target, a = el.selectionStart, b = el.selectionEnd, next = localizeDigits(el.value);
        if (next !== el.value) { el.value = next; el.setSelectionRange(a, b); }
        setV(next);
      }}
      onBlur={(e) => { if (!(e.relatedTarget as Element | null)?.closest('[data-keep-editing]')) finish(); }}
      onKeyDown={(e) => {
        if (e.key === 'Escape' || (p.single && e.key === 'Enter') || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) { e.preventDefault(); finish(); }
      }}
      style={{
        position: 'absolute', left: free && dir === 'rtl' && p.right !== undefined ? Math.max(0, p.right - width!) : p.left, top: p.top, width,
        height: free ? Math.max(1.6, rows * 1.4 + 0.2) * p.fontSize : p.height, minHeight: p.fontSize * 1.6,
        overflow: 'hidden', whiteSpace: free ? 'pre' : undefined,
        fontSize: p.fontSize, fontFamily: `${p.family}, Vazirmatn, sans-serif`, color: p.color,
        fontWeight: p.bold ? 700 : 400, fontStyle: p.italic ? 'italic' : 'normal', lineHeight: 1.4,
        textAlign: p.center ? 'center' : undefined, background: 'rgba(255,255,255,.85)',
        border: '1.5px dashed #0f9d8a', outline: 'none', resize: 'none', padding: 0, margin: 0, zIndex: 5,
      }}
    />
  );
}

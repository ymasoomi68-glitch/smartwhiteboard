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
  const finish = (val: string) => { if (!done.current) { done.current = true; p.onDone(val); } };
  const dir = textDir(v);
  const free = p.width === undefined;
  const width = free ? Math.max(160, measureText(v, p.fontSize, p.family, p.bold, p.italic) + 8) : p.width;
  const rows = v.split('\n').length;
  return (
    <textarea
      ref={ref} dir={dir} value={v} aria-label="ویرایش متن" spellCheck={false}
      onChange={(e) => {
        const el = e.target, a = el.selectionStart, b = el.selectionEnd, next = localizeDigits(el.value);
        if (next !== el.value) { el.value = next; el.setSelectionRange(a, b); }
        setV(next);
      }}
      onBlur={() => finish(v)}
      onKeyDown={(e) => {
        if (e.key === 'Escape' || (p.single && e.key === 'Enter') || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) { e.preventDefault(); finish(v); }
      }}
      style={{
        position: 'absolute', left: free && dir === 'rtl' && p.right !== undefined ? p.right - width! : p.left, top: p.top, width,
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

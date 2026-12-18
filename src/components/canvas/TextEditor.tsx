import { useEffect, useRef, useState } from 'react';

interface Props {
  left: number; top: number; width?: number; height?: number; fontSize: number;
  family: string; bold: boolean; italic: boolean; color: string;
  single?: boolean; center?: boolean; value: string; onDone: (v: string) => void;
}

/** ویرایشگر متن روی بوم؛ Esc یا کلیک بیرون = پایان ویرایش */
export default function TextEditor(p: Props) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const done = useRef(false);
  const [v, setV] = useState(p.value);
  useEffect(() => { ref.current?.focus(); ref.current?.select(); }, []);
  const finish = (val: string) => { if (!done.current) { done.current = true; p.onDone(val); } };
  return (
    <textarea
      ref={ref} dir="auto" value={v} aria-label="ویرایش متن" spellCheck={false}
      onChange={(e) => setV(e.target.value)}
      onBlur={() => finish(v)}
      onKeyDown={(e) => {
        if (e.key === 'Escape' || (p.single && e.key === 'Enter') || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) { e.preventDefault(); finish(v); }
      }}
      style={{
        position: 'absolute', left: p.left, top: p.top, width: p.width, height: p.height,
        minWidth: p.width ? undefined : 160, minHeight: p.fontSize * 1.6,
        fontSize: p.fontSize, fontFamily: `${p.family}, Vazirmatn, sans-serif`, color: p.color,
        fontWeight: p.bold ? 700 : 400, fontStyle: p.italic ? 'italic' : 'normal', lineHeight: 1.4,
        textAlign: p.center ? 'center' : undefined, background: 'rgba(255,255,255,.85)',
        border: '1.5px dashed #0f9d8a', outline: 'none', resize: 'both', padding: 0, margin: 0, zIndex: 5,
      }}
    />
  );
}

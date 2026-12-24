import { MousePointer2, Pen, Highlighter, Eraser, Type, Shapes, Hand, ImagePlus, Table2, WandSparkles } from 'lucide-react';
import type { Tool } from '../../types';

const TOOLS: { id: Tool; label: string; Icon: typeof Pen }[] = [
  { id: 'select', label: 'انتخاب', Icon: MousePointer2 },
  { id: 'pen', label: 'قلم', Icon: Pen },
  { id: 'magic', label: 'جادویی', Icon: WandSparkles },
  { id: 'marker', label: 'ماژیک', Icon: Highlighter },
  { id: 'eraser', label: 'پاک‌کن', Icon: Eraser },
  { id: 'text', label: 'متن', Icon: Type },
  { id: 'shape', label: 'شکل‌ها', Icon: Shapes },
  { id: 'hand', label: 'جابه‌جایی', Icon: Hand },
];

interface Props { tool: Tool; setTool: (t: Tool) => void; onImage: () => void; onTable: () => void }

export default function Toolbar({ tool, setTool, onImage, onTable }: Props) {
  const btn = 'flex h-14 w-14 shrink-0 flex-col items-center justify-center gap-0.5 rounded-lg text-[11px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-white';
  return (
    <aside className="flex w-[4.5rem] shrink-0 flex-col items-center gap-1 overflow-y-auto bg-slate9 py-2 text-white">
      {TOOLS.map(({ id, label, Icon }) => (
        <button key={id} title={label} aria-label={label} aria-pressed={tool === id} onClick={() => setTool(id)}
          className={`${btn} ${tool === id ? 'bg-accent' : 'hover:bg-white/10'}`}>
          <Icon size={22} />{label}
        </button>
      ))}
      <div className="my-1 h-px w-10 bg-white/20" />
      <button title="درج تصویر" aria-label="درج تصویر" onClick={onImage} className={`${btn} hover:bg-white/10`}><ImagePlus size={22} />تصویر</button>
      <button title="درج جدول" aria-label="درج جدول" onClick={onTable} className={`${btn} hover:bg-white/10`}><Table2 size={22} />جدول</button>
    </aside>
  );
}

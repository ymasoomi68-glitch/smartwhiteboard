import { MousePointer2, Pen, Highlighter, Eraser, Type, Shapes, Hand, ImagePlus, Table2, Bold, Italic } from 'lucide-react';
import { FONTS, SHAPE_LABELS, type ShapeKind, type Tool, type ToolCfg } from '../../types';

const TOOLS: { id: Tool; label: string; Icon: typeof Pen }[] = [
  { id: 'select', label: 'انتخاب', Icon: MousePointer2 },
  { id: 'pen', label: 'قلم', Icon: Pen },
  { id: 'marker', label: 'ماژیک', Icon: Highlighter },
  { id: 'eraser', label: 'پاک‌کن', Icon: Eraser },
  { id: 'text', label: 'متن', Icon: Type },
  { id: 'shape', label: 'شکل‌ها', Icon: Shapes },
  { id: 'hand', label: 'جابه‌جایی', Icon: Hand },
];
const COLORS = ['#111827', '#dc2626', '#2563eb', '#16a34a', '#f59e0b', '#9333ea', '#ec4899', '#ffffff'];
const vert = { writingMode: 'vertical-lr', direction: 'rtl' } as const;

interface Props {
  tool: Tool; setTool: (t: Tool) => void; cfg: ToolCfg; setCfg: (c: Partial<ToolCfg>) => void;
  onImage: () => void; onTable: () => void;
}

export default function Toolbar({ tool, setTool, cfg, setCfg, onImage, onTable }: Props) {
  const colorful = ['pen', 'marker', 'shape', 'text'].includes(tool);
  const widthy = ['pen', 'marker', 'shape', 'eraser'].includes(tool);
  const btn = 'flex h-14 w-14 shrink-0 flex-col items-center justify-center gap-0.5 rounded-lg text-[11px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-white';
  const field = 'w-16 rounded bg-white/10 px-1 py-0.5 text-[11px] outline-none';
  return (
    <aside className="flex w-[4.75rem] shrink-0 flex-col items-center gap-1 overflow-y-auto bg-slate9 py-2 text-white">
      {TOOLS.map(({ id, label, Icon }) => (
        <button key={id} title={label} aria-label={label} aria-pressed={tool === id} onClick={() => setTool(id)}
          className={`${btn} ${tool === id ? 'bg-accent' : 'hover:bg-white/10'}`}>
          <Icon size={22} />{label}
        </button>
      ))}
      <button title="درج تصویر" aria-label="درج تصویر" onClick={onImage} className={`${btn} hover:bg-white/10`}><ImagePlus size={22} />تصویر</button>
      <button title="درج جدول" aria-label="درج جدول" onClick={onTable} className={`${btn} hover:bg-white/10`}><Table2 size={22} />جدول</button>

      {tool !== 'hand' && tool !== 'select' && (
        <div className="mt-2 flex w-full flex-col items-center gap-2 border-t border-white/15 pt-3">
          {tool === 'shape' && (
            <>
              <select aria-label="نوع شکل" value={cfg.shape} onChange={(e) => setCfg({ shape: e.target.value as ShapeKind })} className={field}>
                {(Object.keys(SHAPE_LABELS) as ShapeKind[]).map((k) => <option key={k} value={k} className="text-black">{SHAPE_LABELS[k]}</option>)}
              </select>
              {cfg.shape === 'polygon' && (
                <label className="text-center text-[11px]">اضلاع
                  <input type="number" min={3} max={12} value={cfg.sides} onChange={(e) => setCfg({ sides: Math.min(12, Math.max(3, +e.target.value || 5)) })} className={field} />
                </label>
              )}
              <label className="flex items-center gap-1 text-[11px]">
                <input type="checkbox" checked={cfg.fill} onChange={(e) => setCfg({ fill: e.target.checked })} />رنگ داخل
              </label>
            </>
          )}
          {colorful && (
            <div className="grid grid-cols-2 gap-1.5">
              {COLORS.map((c) => (
                <button key={c} aria-label={`رنگ ${c}`} onClick={() => setCfg({ color: c })} style={{ background: c }}
                  className={`h-6 w-6 rounded-full border ${cfg.color === c ? 'ring-2 ring-white ring-offset-2 ring-offset-slate9' : 'border-white/30'}`} />
              ))}
              <input type="color" aria-label="رنگ دلخواه" value={cfg.color} onChange={(e) => setCfg({ color: e.target.value })} className="col-span-2 h-6 w-full cursor-pointer rounded bg-transparent" />
            </div>
          )}
          {tool === 'text' && (
            <>
              <select aria-label="فونت" value={cfg.family} onChange={(e) => setCfg({ family: e.target.value })} className={field}>
                {FONTS.map((f) => <option key={f} value={f} className="text-black">{f}</option>)}
              </select>
              <label className="text-center text-[11px]">اندازه
                <input type="number" min={10} max={200} value={cfg.fontSize} onChange={(e) => setCfg({ fontSize: Math.min(200, Math.max(10, +e.target.value || 28)) })} className={field} />
              </label>
              <div className="flex gap-1">
                <button aria-label="ضخیم" aria-pressed={cfg.bold} onClick={() => setCfg({ bold: !cfg.bold })} className={`rounded p-1.5 ${cfg.bold ? 'bg-accent' : 'bg-white/10'}`}><Bold size={16} /></button>
                <button aria-label="مورب" aria-pressed={cfg.italic} onClick={() => setCfg({ italic: !cfg.italic })} className={`rounded p-1.5 ${cfg.italic ? 'bg-accent' : 'bg-white/10'}`}><Italic size={16} /></button>
              </div>
            </>
          )}
          {widthy && (
            <label className="flex flex-col items-center text-[11px]">{tool === 'eraser' ? 'اندازه' : 'ضخامت'}
              <input type="range" min={tool === 'eraser' ? 8 : 1} max={tool === 'eraser' ? 80 : tool === 'marker' ? 50 : 24}
                value={cfg.width} onChange={(e) => setCfg({ width: +e.target.value })} className="h-24 w-6" style={vert} />
            </label>
          )}
          {tool === 'marker' && (
            <label className="flex flex-col items-center text-[11px]">شفافیت
              <input type="range" min={10} max={100} value={Math.round(cfg.opacity * 100)} onChange={(e) => setCfg({ opacity: +e.target.value / 100 })} className="h-20 w-6" style={vert} />
            </label>
          )}
        </div>
      )}
    </aside>
  );
}

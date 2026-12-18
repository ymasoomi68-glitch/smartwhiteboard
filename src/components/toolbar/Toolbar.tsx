import { Pen, Highlighter, Eraser, Hand } from 'lucide-react';
import type { Tool, ToolCfg } from '../../types';

const TOOLS: { id: Tool; label: string; Icon: typeof Pen }[] = [
  { id: 'pen', label: 'قلم', Icon: Pen },
  { id: 'marker', label: 'ماژیک', Icon: Highlighter },
  { id: 'eraser', label: 'پاک‌کن', Icon: Eraser },
  { id: 'hand', label: 'جابه‌جایی', Icon: Hand },
];
const COLORS = ['#111827', '#dc2626', '#2563eb', '#16a34a', '#f59e0b', '#9333ea', '#ec4899', '#ffffff'];

interface Props {
  tool: Tool;
  setTool: (t: Tool) => void;
  cfg: ToolCfg;
  setCfg: (c: Partial<ToolCfg>) => void;
}

export default function Toolbar({ tool, setTool, cfg, setCfg }: Props) {
  const drawable = tool === 'pen' || tool === 'marker';
  return (
    <aside className="flex w-[4.5rem] shrink-0 flex-col items-center gap-1 overflow-y-auto bg-slate9 py-2 text-white">
      {TOOLS.map(({ id, label, Icon }) => (
        <button
          key={id}
          title={label}
          aria-label={label}
          aria-pressed={tool === id}
          onClick={() => setTool(id)}
          className={`flex h-14 w-14 flex-col items-center justify-center gap-0.5 rounded-lg text-[11px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-white ${
            tool === id ? 'bg-accent' : 'hover:bg-white/10'
          }`}
        >
          <Icon size={22} />
          {label}
        </button>
      ))}
      {tool !== 'hand' && (
        <div className="mt-2 flex w-full flex-col items-center gap-2 border-t border-white/15 pt-3">
          {drawable && (
            <div className="grid grid-cols-2 gap-1.5">
              {COLORS.map((c) => (
                <button
                  key={c}
                  aria-label={`رنگ ${c}`}
                  onClick={() => setCfg({ color: c })}
                  style={{ background: c }}
                  className={`h-6 w-6 rounded-full border ${cfg.color === c ? 'ring-2 ring-white ring-offset-2 ring-offset-slate9' : 'border-white/30'}`}
                />
              ))}
              <input
                type="color"
                aria-label="رنگ دلخواه"
                value={cfg.color}
                onChange={(e) => setCfg({ color: e.target.value })}
                className="col-span-2 h-6 w-full cursor-pointer rounded bg-transparent"
              />
            </div>
          )}
          <label className="flex flex-col items-center text-[11px]">
            {tool === 'eraser' ? 'اندازه' : 'ضخامت'}
            <input
              type="range" min={tool === 'eraser' ? 8 : 1} max={tool === 'eraser' ? 80 : tool === 'marker' ? 50 : 24}
              value={cfg.width} onChange={(e) => setCfg({ width: +e.target.value })}
              className="h-24 w-6" style={{ writingMode: 'vertical-lr', direction: 'rtl' }}
            />
          </label>
          {tool === 'marker' && (
            <label className="flex flex-col items-center text-[11px]">
              شفافیت
              <input
                type="range" min={10} max={100} value={Math.round(cfg.opacity * 100)}
                onChange={(e) => setCfg({ opacity: +e.target.value / 100 })}
                className="h-20 w-6" style={{ writingMode: 'vertical-lr', direction: 'rtl' }}
              />
            </label>
          )}
        </div>
      )}
    </aside>
  );
}

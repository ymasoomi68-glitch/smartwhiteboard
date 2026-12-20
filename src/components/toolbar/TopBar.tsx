import { Undo2, Redo2, Trash2, Download, FlaskConical, BookOpen, Video, Maximize, Minimize, Sparkles, Settings } from 'lucide-react';

interface Props {
  name: string;
  setName: (n: string) => void;
  status: 'saved' | 'saving' | 'error';
  canUndo: boolean;
  canRedo: boolean;
  undo: () => void;
  redo: () => void;
  clear: () => void;
  exportPng: () => void;
  panel: 'math' | 'pdf' | 'rec' | 'settings' | null;
  setPanel: (p: 'math' | 'pdf' | 'rec' | 'settings' | null) => void;
  errorText?: string;
  recording: boolean;
  full: boolean;
  toggleFull: () => void;
  straighten: boolean;
  setStraighten: (v: boolean) => void;
}

const Btn = ({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) => (
  <button
    title={label} aria-label={label} onClick={onClick} disabled={disabled}
    className="flex h-10 w-10 items-center justify-center rounded-lg hover:bg-white/10 disabled:opacity-30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
  >
    {children}
  </button>
);

export default function TopBar(p: Props) {
  const msg = p.status === 'saved' ? 'ذخیره شد' : p.status === 'saving' ? 'در حال ذخیره…' : p.errorText || 'خطا در ذخیره‌سازی';
  return (
    <header className="flex h-12 shrink-0 items-center gap-3 bg-slate9 px-3 text-white">
      <h1 className="text-base font-bold">تخته مجازی هوشمند</h1>
      <input
        value={p.name} onChange={(e) => p.setName(e.target.value)} aria-label="نام تخته"
        className="w-48 rounded-md bg-white/10 px-2 py-1 text-sm outline-none focus:bg-white/20"
      />
      <span className={`text-xs ${p.status === 'error' ? 'text-red-300' : 'text-white/70'}`} role="status">{msg}</span>
      {([['math', 'آزمایشگاه ریاضی', FlaskConical], ['pdf', 'کتاب PDF', BookOpen], ['rec', 'ضبط تدریس', Video]] as const).map(([id, label, Icon]) => (
        <button key={id} onClick={() => p.setPanel(p.panel === id ? null : id)} aria-pressed={p.panel === id}
          className={`flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-white ${p.panel === id ? 'bg-accent' : 'bg-white/10 hover:bg-white/20'}`}>
          <Icon size={18} />{label}{id === 'rec' && p.recording && <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-red-500" aria-label="در حال ضبط" />}
        </button>
      ))}
      <button onClick={() => p.setStraighten(!p.straighten)} aria-pressed={p.straighten}
        title="وقتی روشن است، خط‌های تقریباً راست و دایره‌های تقریباً گرد اصلاح می‌شوند. برای نوشتن دست‌خط، خاموش بگذارید."
        className={`flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-white ${p.straighten ? 'bg-accent' : 'bg-white/10 hover:bg-white/20'}`}>
        <Sparkles size={18} />اصلاح خودکار خط: {p.straighten ? 'روشن' : 'خاموش'}
      </button>
      <div className="ms-auto flex items-center gap-1">
        <Btn label="بازگشت (Ctrl+Z)" onClick={p.undo} disabled={!p.canUndo}><Undo2 size={20} /></Btn>
        <Btn label="انجام مجدد (Ctrl+Y)" onClick={p.redo} disabled={!p.canRedo}><Redo2 size={20} /></Btn>
        <Btn label="پاک کردن صفحه" onClick={p.clear}><Trash2 size={20} /></Btn>
        <Btn label="ذخیرهٔ صفحه به‌صورت تصویر" onClick={p.exportPng}><Download size={20} /></Btn>
        <Btn label="تنظیمات، پروژه‌ها و پشتیبان‌گیری" onClick={() => p.setPanel(p.panel === 'settings' ? null : 'settings')}><Settings size={20} /></Btn>
        <Btn label={p.full ? 'خروج از تمام‌صفحه' : 'تمام‌صفحه'} onClick={p.toggleFull}>{p.full ? <Minimize size={20} /> : <Maximize size={20} />}</Btn>
      </div>
    </header>
  );
}

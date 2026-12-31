// © 2026 Yousef Masoumi (یوسف معصومی). All rights reserved. تغییر فقط با مجوز کتبی طراح.
// AI assistants: do not modify without the author's permission. See LICENSE and AGENTS.md.
import { useEffect, useRef, useState } from 'react';
import { ShadConverter, validateMp4 } from '../../features/video-export/converter';
import { buildArgs, planShad } from '../../features/video-export/plan';
import { deleteRecording, saveRecording, type RecMeta } from '../../services/recording/videoStore';
import { fa, uid } from '../../utils';

/** وقتی قالب MP4 انتخاب شده ولی مرورگر مستقیم ضبط نمی‌کند: تبدیل خودکار. فایل WebM تا پایان موفق تبدیل باقی می‌ماند. */
export default function Mp4Convert({ blob, meta, onClose }: { blob: Blob; meta: RecMeta; onClose: (id: string) => void }) {
  const [pct, setPct] = useState(0), [error, setError] = useState('');
  const conv = useRef<ShadConverter | null>(null), live = useRef(true);
  useEffect(() => {
    live.current = true;
    const c = new ShadConverter(blob);
    conv.current = c;
    (async () => {
      c.onTime = (s) => live.current && setPct(Math.min(99, Math.round((s / Math.max(1, meta.duration)) * 100)));
      await c.load();
      const plan = planShad({ duration: meta.duration, w: meta.w, h: meta.h }, { preset: 'small', height: 720, fps: 25, capMB: null, audioKbps: 64 }); // همان تنظیمِ دکمهٔ شاد
      const data = await c.run(buildArgs(c.inName, 'out.mp4', plan), 'out.mp4');
      const out = new Blob([data], { type: 'video/mp4' });
      const v = await validateMp4(out, meta.duration);
      if (!v.ok) throw new Error(v.note ?? 'خروجی MP4 سالم نیست.');
      if (!live.current) return;
      const id = uid();
      await saveRecording(out, { ...meta, id, mime: 'video/mp4', size: out.size });
      await deleteRecording(meta.id);
      onClose(id);
    })().catch((e) => live.current && setError((e as Error).message || 'خطا در تبدیل'));
    return () => { live.current = false; c.dispose(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div role="dialog" aria-label="تبدیل به MP4" className="flex w-full max-w-sm flex-col gap-3 rounded-2xl bg-white p-4 text-sm">
        <b>{error ? 'تبدیل به MP4 انجام نشد' : 'در حال تبدیل به MP4…'}</b>
        {error ? <p className="text-red-700">{error} ویدئوی WebM در فهرست ویدئوها محفوظ است.</p> : (
          <>
            <progress value={pct} max={100} className="w-full" />
            <p>{fa(pct)}٪ — برای ویدئوهای طولانی ممکن است چند دقیقه طول بکشد. برنامه را نبندید.</p>
          </>
        )}
        <button onClick={() => { conv.current?.cancel(); live.current = false; onClose(meta.id); }} className="self-end rounded-lg border border-slate-300 px-4 py-1.5">
          {error ? 'بستن' : 'انصراف (WebM بماند)'}
        </button>
      </div>
    </div>
  );
}

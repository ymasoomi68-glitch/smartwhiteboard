import { useState } from 'react';
import { applyUpdate, usePwa } from '../../pwa/pwa';

/** پیام‌های کوتاه دربارهٔ به‌روزرسانی و آمادگی آفلاین */
export default function PwaBanner() {
  const p = usePwa();
  const [hide, setHide] = useState(false), [seen, setSeen] = useState(() => { try { return localStorage.getItem('smartwb.offline-notice') === '1'; } catch { return false; } });
  const box = 'fixed bottom-16 right-3 z-40 flex max-w-sm items-center gap-3 rounded-xl bg-slate9 px-4 py-3 text-sm text-white shadow-xl';
  if (p.needRefresh && !hide)
    return (
      <div role="status" className={box}>
        نسخهٔ جدید برنامه آماده است.
        <button onClick={applyUpdate} className="rounded-lg bg-accent px-3 py-1">به‌روزرسانی</button>
        <button onClick={() => setHide(true)} className="text-white/70 hover:text-white">بعداً</button>
      </div>
    );
  if (p.offlineReady && !seen)
    return (
      <div role="status" className={box}>
        برنامه آمادهٔ کار بدون اینترنت است.
        <button onClick={() => { setSeen(true); try { localStorage.setItem('smartwb.offline-notice', '1'); } catch { /* ignore */ } }} className="rounded-lg bg-accent px-3 py-1">باشه</button>
      </div>
    );
  return null;
}

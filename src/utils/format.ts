import { fa } from './index';

export const fmtTime = (sec: number) => {
  const s = Math.max(0, Math.round(sec)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  const p = (n: number) => fa(n).padStart(2, '۰');
  return (h ? `${fa(h)}:` : '') + `${p(m)}:${p(r)}`;
};
export const fmtSize = (b: number) =>
  b < 1024 * 1024 ? `${fa(Math.max(1, Math.round(b / 1024)))} کیلوبایت` : b < 1024 ** 3 ? `${(b / 1024 ** 2).toLocaleString('fa-IR', { maximumFractionDigits: 1 })} مگابایت` : `${(b / 1024 ** 3).toLocaleString('fa-IR', { maximumFractionDigits: 2 })} گیگابایت`;
export const fmtDate = (t: number) => new Date(t).toLocaleString('fa-IR', { dateStyle: 'medium', timeStyle: 'short' });

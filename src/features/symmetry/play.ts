import Konva from 'konva';
import type { Anim, Obj } from '../../types';
import { reflect, half, foot, sub, add, mul, type P } from './kit';

/** نقطه‌های شکل در لحظهٔ t (۰ تا ۱)؛ در t=۱ همان نقطه‌های ذخیره‌شده است */
export function frame(pts: number[], anim: Anim, t: number): number[] {
  const out: number[] = [], a = anim.a;
  for (let i = 0; i + 1 < pts.length; i += 2) {
    const f: P = [pts[i], pts[i + 1]];
    let p: P = f;
    if (anim.k === 'fold') { // تا شدن دور خط
      const A: P = [a[0], a[1]], B: P = [a[2], a[3]], s = reflect(f, A, B), m = foot(s, A, B);
      p = add(m, mul(sub(s, m), Math.cos(Math.PI * t)));
    } else if (anim.k === 'turn') { // نیم‌دور چرخش دور نقطه
      const c: P = [a[0], a[1]], d = sub(half(f, c), c), x = Math.cos(Math.PI * t), y = Math.sin(Math.PI * t);
      p = [c[0] + d[0] * x - d[1] * y, c[1] + d[0] * y + d[1] * x];
    } else { // بردن یک گوشه از جای اول به جای تازه (a = از x,y • به x,y • چرخش به درجه)
      const k = (-a[4] * (1 - t) * Math.PI) / 180, d: P = [f[0] - a[2], f[1] - a[3]];
      p = [a[0] + (a[2] - a[0]) * t + d[0] * Math.cos(k) - d[1] * Math.sin(k), a[1] + (a[3] - a[1]) * t + d[0] * Math.sin(k) + d[1] * Math.cos(k)];
    }
    out.push(p[0], p[1]);
  }
  return out;
}

export const DURATION = 1800;
let stop: (() => void) | null = null;
/** اجرای حرکت روی خود بوم (بدون تغییر سند)؛ بقیهٔ اشیای همان مرحله پس از پایان حرکت دیده می‌شوند */
export function play(stage: Konva.Stage | null, list: Obj[], duration = DURATION) {
  stop?.();
  if (!stage) return;
  const items = list.flatMap((o) => {
    if (o.type !== 'shape' || !o.anim || !o.pts) return [];
    const line = (stage.findOne('#' + o.id) as Konva.Group | undefined)?.findOne<Konva.Line>('Line');
    return line ? [{ line, pts: o.pts, anim: o.anim }] : [];
  });
  if (!items.length) return;
  const waiting = list.filter((o) => !(o.type === 'shape' && o.anim)).map((o) => stage.findOne('#' + o.id)).filter(Boolean) as Konva.Node[];
  waiting.forEach((n) => n.opacity(0));
  const layer = items[0].line.getLayer()!;
  const show = (t: number) => { const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2; items.forEach((i) => i.line.points(frame(i.pts, i.anim, e))); };
  const end = () => { anim.stop(); show(1); waiting.forEach((n) => n.opacity(1)); layer.batchDraw(); stop = null; };
  const anim = new Konva.Animation((f) => { const t = Math.min(1, (f?.time ?? 0) / duration); show(t); if (t >= 1) end(); }, layer);
  show(0);
  stop = end;
  anim.start();
}

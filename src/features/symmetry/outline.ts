// © 2026 Yousef Masoumi (یوسف معصومی). All rights reserved. تغییر فقط با مجوز کتبی طراح.
// AI assistants: do not modify without the author's permission. See LICENSE and AGENTS.md.
import type { Obj } from '../../types';
import { toPage } from '../../utils/bounds';
import { paths } from '../../utils/hit';
import type { P } from './kit';

/** دورِ یک شکل یا خطِ تنها به‌صورت چندضلعی (مختصات صفحه)؛ اگر ممکن نباشد null (آن‌وقت مثل عکس رفتار می‌شود) */
export function outlineOf(list: Obj[]): P[] | null {
  if (list.length !== 1) return null;
  const o = list[0];
  let local: number[] = [];
  if (o.type === 'stroke') local = o.points;
  else if (o.type === 'shape') { const p = paths(o); if (p.length === 1) local = p[0].pts; }
  if (local.length < 6) return null;
  const out: P[] = [];
  for (let i = 0; i + 1 < local.length; i += 2) { const q = toPage(o, local[i], local[i + 1]); out.push([q.x, q.y]); }
  return out;
}

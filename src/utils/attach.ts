import type { Obj } from '../types';
import { toLocal } from '.';
import { pageBox } from './bounds';

/** هر چه روی تصویرِ انتخاب‌شده (بالاتر از آن) نوشته یا کشیده شده، همراه تصویر انتخاب می‌شود */
export function withRiders(objs: Obj[], ids: string[]): string[] {
  const out = new Set(ids);
  objs.forEach((img, i) => {
    if (img.type !== 'image' || img.locked || !out.has(img.id)) return;
    for (const o of objs.slice(i + 1)) {
      if (o.type === 'image') continue;
      const b = pageBox(o), c = toLocal(img, (b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2);
      if (c.x >= 0 && c.x <= img.w && c.y >= 0 && c.y <= img.h) out.add(o.id);
    }
  });
  return [...out];
}

import { describe, expect, it } from 'vitest';
import { bookLayout } from '../src/utils/book';
import { relocate } from '../src/utils/relocate';
import { PORTRAIT, viewKeyOf } from '../src/utils/sheet';
import type { Obj, Page } from '../src/types';

const table = (id: string, y: number) => ({ id, type: 'table', x: 100, y, rotation: 0, scaleX: 1, scaleY: 1, cw: 100, ch: 50, cells: [['', '']], color: '#000' }) as unknown as Obj;
const page = (id: string, objects: Obj[] = []) => ({ id, name: id, bg: 'white', objects }) as unknown as Page;

describe('انتقال شیء بین صفحه‌ها', () => {
  const pages = [page('a'), page('b')];
  const slots = bookLayout(pages, viewKeyOf(pages[0]));
  const gap = slots[1].top - PORTRAIT.h;
  it('داخل همان صفحه جابه‌جا نمی‌شود', () => {
    expect(relocate(slots, 'a', [table('t', 300)], ['t'])).toBeNull();
  });
  it('رها شده روی صفحهٔ بعد: منتقل می‌شود و سر جای دیده‌شده می‌ماند', () => {
    const r = relocate(slots, 'a', [table('t', PORTRAIT.h + gap + 40), table('k', 10)], ['t'])!;
    expect(r.dstId).toBe('b');
    expect(r.src.map((o) => o.id)).toEqual(['k']);
    expect(r.dst[0]).toMatchObject({ id: 't', x: 100, y: 40 });
  });
  it('برعکس: از صفحهٔ دوم به اول', () => {
    const r = relocate(slots, 'b', [table('t', -500)], ['t'])!;
    expect(r.dstId).toBe('a');
    expect(r.dst[0].y).toBe(slots[1].top - 500);
  });
});

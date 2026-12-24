import type { Page } from '../types';

export const PAGE_GAP = 24; // فاصلهٔ دو صفحهٔ پشت‌سرهم (مختصات تخته)
export interface Slot { page: Page; index: number; top: number; h: number }

/** صفحه‌های یک کتاب، زیر هم */
export function bookLayout(pages: Page[], bookId: string): Slot[] {
  const out: Slot[] = [];
  let top = 0;
  pages.forEach((page, index) => {
    if (page.pdf?.id !== bookId) return;
    out.push({ page, index, top, h: page.pdf.h });
    top += page.pdf.h + PAGE_GAP;
  });
  return out;
}
/** صفحه‌ای که مختصهٔ عمودی y (از ابتدای کتاب) در آن است */
export const slotAt = (slots: Slot[], y: number) => slots.find((s) => y < s.top + s.h + PAGE_GAP / 2) ?? slots[slots.length - 1];

/** شمارهٔ (اندیس سراسری) صفحه‌های همان «فایل»: یک کتاب، یا همهٔ صفحه‌های غیر PDF */
export const fileIndexes = (pages: Page[], at: number) => {
  const id = pages[at]?.pdf?.id;
  return pages.flatMap((p, i) => (p.pdf?.id === id ? [i] : []));
};

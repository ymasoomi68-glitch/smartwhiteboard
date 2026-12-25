export const ASPECTS = ['16:9', '9:16', '4:3', '3:4', '1:1'] as const;
export type Aspect = (typeof ASPECTS)[number];
export const ASPECT_LABELS: Record<Aspect, string> = { '16:9': '۱۶:۹ (افقی)', '9:16': '۹:۱۶ (عمودی، موبایل)', '4:3': '۴:۳ (افقی)', '3:4': '۳:۴ (عمودی)', '1:1': '۱:۱ (مربع)' };
export const ratioOf = (a: Aspect) => a.split(':').map(Number) as [number, number];
const even = (n: number) => Math.round(n / 2) * 2;
/** ابعاد ویدئو؛ short = ضلع کوتاه (۴۸۰، ۷۲۰، …) */
export function videoSize(a: Aspect, short: number): { w: number; h: number } {
  const [x, y] = ratioOf(a);
  return x >= y ? { w: even((short * x) / y), h: short } : { w: short, h: even((short * y) / x) };
}

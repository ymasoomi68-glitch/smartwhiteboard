export type Tool = 'pen' | 'marker' | 'eraser' | 'hand';
export type Bg = 'white' | 'grid' | 'ruled' | 'dots' | 'math' | 'handwriting' | 'axes';

export interface Stroke {
  id: string;
  kind: 'pen' | 'marker';
  color: string;
  width: number;
  opacity: number;
  points: number[];
}
export interface Page {
  id: string;
  name: string;
  bg: Bg;
  strokes: Stroke[];
}
export interface Doc {
  name: string;
  pages: Page[];
  current: number;
}
export interface View { x: number; y: number; scale: number }
export interface ToolCfg { color: string; width: number; opacity: number }

export const BG_LABELS: Record<Bg, string> = {
  white: 'سفید',
  grid: 'شطرنجی',
  ruled: 'خط‌دار',
  dots: 'نقطه‌ای',
  math: 'دفتر ریاضی',
  handwriting: 'دفتر مشق',
  axes: 'محور مختصات',
};

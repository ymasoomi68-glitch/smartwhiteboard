import type { Tool } from '../types';

const svg = (body: string) =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='28' height='28' viewBox='0 0 28 28'>${body}</svg>`)}")`;
const pencil = (fill: string) =>
  `<path d='M3 25l2-7L19 4a2.5 2.5 0 0 1 3.5 0l1.5 1.5a2.5 2.5 0 0 1 0 3.5L10 23z' fill='${fill}' stroke='#111827' stroke-width='1.5' stroke-linejoin='round'/><path d='M3 25l2-7 5 5z' fill='#111827'/>`;

/** مکان‌نمای هر ابزار؛ نوک مداد/ماژیک در نقطهٔ (۳،۲۵) است */
export function cursorFor(tool: Tool): string {
  switch (tool) {
    case 'magic': return `${svg(pencil('#a855f7'))} 3 25, crosshair`;
    case 'pen': return `${svg(pencil('#fbbf24'))} 3 25, crosshair`;
    case 'marker': return `${svg(pencil('#fde047'))} 3 25, crosshair`;
    case 'eraser': return 'cell';
    case 'text': return 'text';
    case 'hand': return 'grab';
    case 'select': return 'default';
    default: return 'crosshair';
  }
}

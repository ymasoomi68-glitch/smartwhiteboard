import { createRoot } from 'react-dom/client';
import { Stage, Layer } from 'react-konva';
import type Konva from 'konva';
import ObjectNode, { loadImage } from '../../components/canvas/ObjectNode';
import type { Obj } from '../../types';

/** رسم حاشیه‌نویسی‌های یک صفحه روی بومِ شفاف (فقط لایهٔ نوشته‌ها، بدون محتوای PDF) و بازگرداندن PNG؛ در صورت نبودن شیء، null */
export async function renderOverlay(objects: Obj[], W: number, H: number, ratio = 2): Promise<string | null> {
  if (!objects.length) return null;
  await Promise.all(objects.map((o) => (o.type === 'image' ? loadImage(o.src) : null)));
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:-99999px;top:0';
  document.body.appendChild(host);
  const root = createRoot(host);
  let stage: Konva.Stage | null = null;
  await new Promise<void>((res) => {
    root.render(
      <Stage width={W} height={H} ref={(s) => { stage = s; }}>
        <Layer listening={false}>{objects.map((o) => <ObjectNode key={o.id} o={o} draggable={false} />)}</Layer>
      </Stage>,
    );
    requestAnimationFrame(() => requestAnimationFrame(() => res()));
  });
  const s = stage as Konva.Stage | null;
  s?.draw();
  const url = s ? s.toDataURL({ pixelRatio: ratio }) : null;
  root.unmount();
  host.remove();
  return url;
}

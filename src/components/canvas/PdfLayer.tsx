import { useEffect, useState } from 'react';
import { Rect, Image as KImage } from 'react-konva';
import type { PdfRef } from '../../types';
import { renderPageTask } from '../../services/pdf/pdfStore';

/** صفحهٔ PDF به‌عنوان لایهٔ زیرین؛ با تغییر بزرگ‌نمایی با وضوح مناسب دوباره رسم می‌شود */
export default function PdfLayer({ pdf, scale }: { pdf: PdfRef; scale: number }) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const want = Math.min(3200, Math.max(700, pdf.w * scale * dpr));
  const bucket = Math.round(2 ** (Math.ceil(Math.log2(want) * 2) / 2));
  const [img, setImg] = useState<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const c = document.createElement('canvas');
    let live = true, task: ReturnType<typeof renderPageTask> | undefined;
    const t = setTimeout(() => {
      task = renderPageTask(pdf.id, pdf.n, c, Math.min(bucket, 3200));
      task.done.then(() => live && setImg(c)).catch(() => undefined);
    }, img ? 150 : 0);
    return () => { live = false; clearTimeout(t); task?.cancel(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pdf.id, pdf.n, bucket]);

  return (
    <>
      <Rect width={pdf.w} height={pdf.h} fill="#ffffff" stroke="#94a3b8" strokeWidth={1} strokeScaleEnabled={false} perfectDrawEnabled={false} />
      {img && <KImage image={img} width={pdf.w} height={pdf.h} />}
    </>
  );
}

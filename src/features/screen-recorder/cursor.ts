export interface CursorInfo { tool: string; color: string; width: number; scale: number }

/** مکان‌نما روی ویدئو: x,y در پیکسل ویدئو و k = نسبت ویدئو به صفحه */
export function drawCursor(c: CanvasRenderingContext2D, x: number, y: number, k: number, i: CursorInfo) {
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  c.lineJoin = 'round';
  if (i.tool === 'pen' || i.tool === 'magic') {
    // مداد؛ نوک آن دقیقاً روی نقطهٔ نوشتن
    const poly = (pts: number[], fill: string) => {
      c.beginPath(); c.moveTo(pts[0], pts[1]);
      for (let n = 2; n < pts.length; n += 2) c.lineTo(pts[n], pts[n + 1]);
      c.closePath(); c.fillStyle = fill; c.fill(); c.lineWidth = 1.5; c.strokeStyle = '#111827'; c.stroke();
    };
    poly([0, 0, 3, -10, 10, -3], '#fde68a');
    poly([3, -10, 21, -28, 28, -21, 10, -3], i.color);
    c.beginPath(); c.arc(0, 0, 1.8, 0, Math.PI * 2); c.fillStyle = '#111827'; c.fill();
  } else if (i.tool === 'marker' || i.tool === 'eraser') {
    const r = Math.max(4, (i.tool === 'eraser' ? i.width : i.width * i.scale) / 2);
    c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2);
    c.fillStyle = i.tool === 'eraser' ? 'rgba(255,255,255,.5)' : i.color;
    if (i.tool === 'marker') c.globalAlpha = 0.45;
    c.fill(); c.globalAlpha = 1; c.lineWidth = 1.5; c.strokeStyle = '#475569'; c.stroke();
  } else {
    c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 18); c.lineTo(5, 14); c.lineTo(8, 21); c.lineTo(12, 19); c.lineTo(9, 13); c.lineTo(15, 13); c.closePath();
    c.fillStyle = '#fff'; c.fill(); c.lineWidth = 1.5; c.strokeStyle = '#111827'; c.stroke();
  }
  c.restore();
}

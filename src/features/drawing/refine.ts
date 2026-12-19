export type Refined =
  | { type: 'stroke'; points: number[] }
  | { type: 'line' | 'ellipse'; x: number; y: number; dx: number; dy: number };

/** هموارسازی لرزش دست و (در صورت روشن‌بودن) تبدیل خط تقریباً صاف به خط راست و حلقهٔ تقریباً گرد به بیضی/دایره */
export function refine(pts: number[], auto: boolean): Refined {
  const n = pts.length / 2;
  let p = pts;
  if (n >= 5) {
    p = [...pts];
    for (let i = 1; i < n - 1; i++) {
      p[2 * i] = (pts[2 * i - 2] + pts[2 * i] + pts[2 * i + 2]) / 3;
      p[2 * i + 1] = (pts[2 * i - 1] + pts[2 * i + 1] + pts[2 * i + 3]) / 3;
    }
  }
  const stroke: Refined = { type: 'stroke', points: p };
  if (!auto || n < 5) return stroke;

  let len = 0;
  for (let i = 2; i < p.length; i += 2) len += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
  const ax = p[0], ay = p[1], bx = p[p.length - 2], by = p[p.length - 1];
  const chord = Math.hypot(bx - ax, by - ay);
  if (len < 40) return stroke;

  // خط راست
  if (chord >= 40 && len < 1.15 * chord) {
    let dev = 0;
    for (let i = 0; i < p.length; i += 2) dev = Math.max(dev, Math.abs((p[i] - ax) * (by - ay) - (p[i + 1] - ay) * (bx - ax)) / chord);
    if (dev <= 0.07 * chord) {
      let ex = bx, ey = by;
      const deg = (Math.atan2(by - ay, bx - ax) * 180) / Math.PI;
      if (Math.abs(deg) < 7 || Math.abs(deg) > 173) ey = ay; // افقی
      else if (Math.abs(Math.abs(deg) - 90) < 7) ex = ax; // عمودی
      return { type: 'line', x: ax, y: ay, dx: ex - ax, dy: ey - ay };
    }
  }

  // حلقهٔ بسته (دایره/بیضی)
  if (len > 160 && chord < 0.25 * len) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i < p.length; i += 2) {
      x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); y0 = Math.min(y0, p[i + 1]); y1 = Math.max(y1, p[i + 1]);
    }
    const a = (x1 - x0) / 2, b = (y1 - y0) / 2, cx = x0 + a, cy = y0 + b;
    if (a > 20 && b > 20) {
      const rs: number[] = [];
      for (let i = 0; i < p.length; i += 2) rs.push(Math.sqrt(((p[i] - cx) / a) ** 2 + ((p[i + 1] - cy) / b) ** 2));
      const m = rs.reduce((s, v) => s + v, 0) / rs.length;
      const sd = Math.sqrt(rs.reduce((s, v) => s + (v - m) ** 2, 0) / rs.length);
      if (sd < 0.12 && m > 0.85 && m < 1.15) {
        if (Math.abs(a - b) / Math.max(a, b) < 0.12) { const r = (a + b) / 2; return { type: 'ellipse', x: cx - r, y: cy - r, dx: 2 * r, dy: 2 * r }; }
        return { type: 'ellipse', x: x0, y: y0, dx: x1 - x0, dy: y1 - y0 };
      }
    }
  }
  return stroke;
}

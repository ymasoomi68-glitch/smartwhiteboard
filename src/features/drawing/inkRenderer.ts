import Konva from 'konva';

/**
 * رسم خطِ در حال نوشتن، بدون انتظار برای فریم بعدی و بدون کشیدن دوبارهٔ کل خط:
 * بخشِ قطعی خط فقط یک بار روی لایهٔ live می‌ماند و دو تکهٔ آخر (تا نوک قلم) روی لایهٔ tip است.
 * هندسهٔ خط همان منحنی Konva با tension است، تا با رها کردن قلم خط هیچ تکانی نخورد.
 */
const T = 0.4;
type Ctx = CanvasRenderingContext2D;

/** دو نقطهٔ کنترل منحنی در نقطهٔ i */
function ctrl(p: number[], i: number): [number, number, number, number] {
  const x0 = p[2 * i - 2], y0 = p[2 * i - 1], x1 = p[2 * i], y1 = p[2 * i + 1], x2 = p[2 * i + 2], y2 = p[2 * i + 3];
  const a = Math.hypot(x1 - x0, y1 - y0), b = Math.hypot(x2 - x1, y2 - y1), s = a + b || 1;
  const fa = (T * a) / s, fb = (T * b) / s;
  return [x1 - fa * (x2 - x0), y1 - fa * (y2 - y0), x1 + fb * (x2 - x0), y1 + fb * (y2 - y0)];
}

/** تکه‌های from تا to-1 (تکهٔ j از نقطهٔ j به j+1)؛ m تعداد نقطه‌های خط */
export function tracePath(c: Ctx, p: number[], from: number, to: number, m = p.length / 2) {
  if (from >= to) return;
  c.moveTo(p[2 * from], p[2 * from + 1]);
  for (let j = from; j < to; j++) {
    const x = p[2 * j + 2], y = p[2 * j + 3];
    if (m < 3) c.lineTo(x, y);
    else if (j === 0) { const a = ctrl(p, 1); c.quadraticCurveTo(a[0], a[1], x, y); }
    else if (j === m - 2) { const a = ctrl(p, j); c.quadraticCurveTo(a[2], a[3], x, y); }
    else { const a = ctrl(p, j), b = ctrl(p, j + 1); c.bezierCurveTo(a[2], a[3], b[0], b[1], x, y); }
  }
}

export interface InkStyle { color: string; width: number; opacity: number }

export class InkRenderer {
  private done = 0; // تعداد تکه‌های قطعیِ رسم‌شده
  private tip: number[];
  private shape: Konva.Shape;
  private solid: boolean;

  /** pts آرایهٔ زندهٔ نقطه‌هاست (فقط به آن اضافه می‌شود) */
  constructor(private live: Konva.Layer, private top: Konva.Layer, private style: InkStyle, private pts: number[]) {
    this.solid = style.opacity >= 1;
    this.tip = [pts[0] + 0.01, pts[1]];
    // برای وقتی که Konva خودش لایه را دوباره می‌کشد (و برای ماژیک نیمه‌شفاف که باید یک‌تکه باشد)
    this.shape = new Konva.Shape({
      listening: false,
      sceneFunc: (k) => {
        const c = (k as unknown as { _context: Ctx })._context;
        const all = this.solid ? this.pts : this.pts.concat(this.tip);
        this.paint(c, all, 0, this.solid ? this.done : all.length / 2 - 1);
      },
    });
    live.add(this.shape);
  }

  private paint(c: Ctx, p: number[], from: number, to: number, m = p.length / 2) {
    if (from >= to) return;
    c.save();
    c.globalAlpha = this.style.opacity; c.strokeStyle = this.style.color; c.lineWidth = this.style.width;
    c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); tracePath(c, p, from, to, m); c.stroke();
    c.restore();
  }

  /** رسم مستقیم روی بوم یک لایه با بزرگ‌نمایی و جابه‌جایی فعلی */
  private on(layer: Konva.Layer, f: (c: Ctx) => void) {
    const st = layer.getStage();
    if (!st) return;
    const c = (layer.getCanvas().getContext() as unknown as { _context: Ctx })._context;
    c.save();
    c.translate(st.x(), st.y()); c.scale(st.scaleX(), st.scaleY());
    f(c);
    c.restore();
  }

  private dirty: [number, number, number, number] | null = null;
  /** فقط جای دُم قبلی پاک می‌شود، نه کل صفحه */
  private wipeTop(next?: number[]) {
    if (this.dirty) {
      const [x0, y0, x1, y1] = this.dirty;
      this.on(this.top, (c) => c.clearRect(x0, y0, x1 - x0, y1 - y0));
    }
    this.dirty = null;
    if (!next) return;
    const xs = next.filter((_, i) => !(i & 1)), ys = next.filter((_, i) => i & 1);
    const m = this.style.width + 4; // حاشیه برای ضخامت خط و انحنا
    this.dirty = [Math.min(...xs) - m, Math.min(...ys) - m, Math.max(...xs) + m, Math.max(...ys) + m];
  }

  update(x: number, y: number) {
    const n = this.pts.length / 2;
    this.tip = n === 1 && x === this.pts[0] && y === this.pts[1] ? [x + 0.01, y] : [x, y];
    if (!this.solid) { this.live.draw(); return; }
    const done = Math.max(0, n - 2);
    if (done > this.done) {
      const from = this.done;
      this.done = done;
      this.on(this.live, (c) => this.paint(c, this.pts, from, done));
    }
    const all = this.pts.concat(this.tip);
    this.wipeTop(all.slice(-8));
    this.on(this.top, (c) => this.paint(c, all, done, all.length / 2 - 1));
  }

  destroy() {
    this.shape.destroy();
    this.live.batchDraw();
    this.top.batchDraw();
  }
}

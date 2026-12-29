import { describe, expect, it } from 'vitest';
import { block, guides, startEdge, onEdge, edgeAt } from '../src/utils/guide';
import { symmetric, snapAxis, foldPart, polyArea } from '../src/features/symmetry/custom';
import { half, reflect, type P } from '../src/features/symmetry/kit';
import { rect } from '../src/features/math-kit';

const ruler = () => [rect(100, 100, 400, 50, { guide: 38 })];
describe('راهنمای خط‌کش', () => {
  const g = guides(ruler());
  it('شروع نزدیک لبه به همان لبه می‌چسبد و دور از آن آزاد است', () => {
    const e = startEdge(g, [200, 92], 22)!;
    expect(onEdge(e, edgeAt(e, [300, 70]), 2)).toEqual([300, 98]);
    expect(startEdge(g, [200, 40], 22)).toBeNull();
  });
  it('شروع روی خط‌کش به نزدیک‌ترین لبه می‌رود', () => {
    expect(startEdge(g, [200, 145], 22)!.a[1]).toBe(150);
  });
  it('خط آزاد وارد خط‌کش نمی‌شود و از آن رد هم نمی‌شود', () => {
    expect(block(g, [200, 80], [210, 120], 2)).toEqual([210, 98]);
    expect(block(g, [200, 80], [210, 200], 2)).toEqual([210, 98]);
    expect(block(g, [200, 80], [210, 60], 2)).toEqual([210, 60]);
  });
});
describe('تقارن دلخواه', () => {
  const square: P[] = [[0, 0], [100, 0], [100, 100], [0, 100]];
  const tri: P[] = [[0, 0], [100, 0], [0, 60]];
  it('خط و مرکز تقارن درست تشخیص داده می‌شود', () => {
    expect(symmetric(square, (p) => reflect(p, [50, 0], [50, 100]))).toBe(true);
    expect(symmetric(square, (p) => half(p, [50, 50]))).toBe(true);
    expect(symmetric(tri, (p) => reflect(p, [50, 0], [50, 100]))).toBe(false);
  });
  it('خط نزدیک عمودی صاف می‌شود', () => {
    const [a, b] = snapAxis([50, 0], [54, 100]);
    expect(Math.abs(a[0] - b[0])).toBeLessThan(1e-6);
  });
  it('خط بیرون از شکل: همهٔ شکل تا می‌شود', () => {
    expect(polyArea(foldPart(square, [150, 0], [150, 100]))).toBeCloseTo(10000);
    expect(polyArea(foldPart(square, [50, 0], [50, 100]))).toBeCloseTo(5000);
  });
});

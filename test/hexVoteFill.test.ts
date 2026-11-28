import { expect, it } from 'vitest';
import { hexFillHeight } from '../src/lib/hexVoteFill';

it('colours the reported fraction of the hexagon across both caps and the middle', () => {
  const cap = (h: number) => h * h * 2;
  const total = 68 * 36 + 2 * cap(17);
  for (const pct of [0, 1, 10, 16, 25, 49.9, 50, 75, 84, 95, 100]) {
    const h = hexFillHeight(pct);
    const area = h < 17 ? cap(h) : h > 53 ? total - cap(70 - h) : cap(17) + 68 * (h - 17);
    expect(100 * area / total).toBeCloseTo(pct, 9);
  }
  expect(hexFillHeight(null)).toBe(0);
});

// The tile is 68 units wide, with a 36-unit middle and two 17-unit triangular caps.
// Invert its cumulative area so the coloured fraction equals the reported vote share.
export function hexFillHeight(percent: number | null): number {
  const areaPerUnitWidth = 36 + 17;
  const capAreaPerUnitWidth = 17 / 2;
  const area = Math.max(0, Math.min(100, percent ?? 0)) / 100 * areaPerUnitWidth;
  if (area < capAreaPerUnitWidth) return Math.sqrt(34 * area);
  if (area > areaPerUnitWidth - capAreaPerUnitWidth) return 70 - Math.sqrt(34 * (areaPerUnitWidth - area));
  return 17 + area - capAreaPerUnitWidth;
}

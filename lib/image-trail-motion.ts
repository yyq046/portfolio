export type TrailPoint = { x: number; y: number };

/** Distance-based sampling keeps slow and fast mouse movements equally spaced. */
export function sampleTrail(
  from: TrailPoint,
  to: TrailPoint,
  threshold: number,
  limit = 4,
) {
  const distance = Math.hypot(to.x - from.x, to.y - from.y);
  const spacing = Math.max(1, threshold);
  const total = Math.floor(distance / spacing);
  const count = Math.min(total, Math.max(1, limit));
  if (!count) return { points: [] as TrailPoint[], anchor: from };
  const points = Array.from({ length: count }, (_, index) => {
    // Large discontinuities get a bounded, evenly distributed set of stamps.
    const fraction =
      total > count ? (index + 1) / count : ((index + 1) * spacing) / distance;
    return {
      x: from.x + (to.x - from.x) * fraction,
      y: from.y + (to.y - from.y) * fraction,
    };
  });
  return { points, anchor: points[points.length - 1] };
}

export function trailPlacement(
  point: TrailPoint,
  width: number,
  height: number,
  size: number,
) {
  const fitted = Math.max(1, Math.min(size, width * 0.48, height * 0.65));
  const half = fitted / 2;
  return {
    x: Math.max(half, Math.min(width - half, point.x)),
    y: Math.max(half, Math.min(height - half, point.y)),
    size: fitted,
  };
}

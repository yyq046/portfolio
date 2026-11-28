export const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

export function wrap(value: number, length: number) {
  return length > 0 ? ((value % length) + length) % length : 0;
}

export function galleryLayout(width: number, height: number, count: number) {
  const cardWidth = Math.min(
    width - 32,
    clamp(width * (width < 600 ? 0.76 : 0.32), 240, 340),
  );
  const cardHeight = Math.min(cardWidth / 0.74, height - 100);
  const step = cardWidth + (width < 600 ? 24 : 38);
  return {
    width,
    height,
    cardWidth,
    cardHeight,
    step,
    // Wrap only when the seam is safely outside the visible viewport.
    loop: count * step > width + cardWidth * 2,
  };
}

export function cardPose(
  x: number,
  width: number,
  height: number,
  bend: number,
) {
  const halfSpan = Math.max(width / 2, 240);
  const sagitta =
    (Math.min(height * 0.17, 90) * Math.min(Math.abs(bend), 8)) / 3;
  if (sagitta < 0.01) return { y: 0, angle: 0 };
  const radius = (halfSpan * halfSpan + sagitta * sagitta) / (2 * sagitta);
  const arcX = clamp(x, -radius * 0.8, radius * 0.8);
  return {
    y: Math.sign(bend) * (radius - Math.sqrt(radius * radius - arcX * arcX)),
    angle: (Math.sign(bend) * Math.asin(arcX / radius) * 180) / Math.PI,
  };
}

export function itemOffset(
  index: number,
  position: number,
  step: number,
  count: number,
  loop: boolean,
) {
  const x = index * step - position;
  return loop
    ? wrap(x + (count * step) / 2, count * step) - (count * step) / 2
    : x;
}

export function advanceGallery(
  current: number,
  target: number,
  ease: number,
  dt: number,
  reduced = false,
) {
  if (reduced || Math.abs(target - current) < 0.1) return target;
  const alpha =
    1 - Math.pow(1 - clamp(ease, 0.01, 1), Math.min(dt, 50) / (1000 / 60));
  return current + (target - current) * alpha;
}

export function activeItem(
  position: number,
  step: number,
  count: number,
  loop: boolean,
) {
  return loop
    ? wrap(Math.round(position / step), count)
    : clamp(Math.round(position / step), 0, Math.max(0, count - 1));
}

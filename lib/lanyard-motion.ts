export type Motion = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
};
export type Rig = {
  width: number;
  height: number;
  cardWidth: number;
  cardHeight: number;
  anchorX: number;
  length: number;
};
export const clamp = (v: number, min: number, max: number) =>
  Math.max(min, Math.min(max, v));
export function makeRig(width: number, height: number): Rig {
  const cardWidth = Math.min(290, width * 0.78, (height - 165) / 1.46);
  const cardHeight = cardWidth * 1.46;
  return {
    width,
    height,
    cardWidth,
    cardHeight,
    anchorX: width / 2,
    length: Math.max(70, Math.min(130, height - cardHeight - 110)),
  };
}
export function restingMotion(r: Rig): Motion {
  return {
    x: r.anchorX,
    y: r.length + 900 / 110,
    vx: 0,
    vy: 0,
    angle: 0,
    spin: 0,
  };
}
export function constrainMotion(s: Motion, r: Rig) {
  const margin = r.cardWidth / 2 + 18;
  const x = clamp(s.x, margin, r.width - margin);
  const y = clamp(s.y, 30, r.height - r.cardHeight - 62);
  if (x !== s.x) s.vx *= -0.25;
  if (y !== s.y) s.vy *= -0.25;
  s.x = x;
  s.y = y;
}
/** Damped elastic pendulum; small integration steps keep long frames stable. */
export function advanceMotion(
  current: Motion,
  rig: Rig,
  elapsed: number,
): Motion {
  const s = { ...current };
  const time = clamp(elapsed, 0, 0.05);
  const steps = Math.max(1, Math.ceil(time / (1 / 120)));
  const dt = time / steps;
  for (let i = 0; i < steps; i++) {
    const dx = s.x - rig.anchorX,
      dy = s.y;
    const length = Math.max(1, Math.hypot(dx, dy));
    const tension = Math.max(0, length - rig.length) * 110;
    const radialSpeed = (s.vx * dx + s.vy * dy) / length;
    const damping = length >= rig.length ? radialSpeed * 13 : 0;
    s.vx += ((-(tension + damping) * dx) / length - s.vx * 1.5) * dt;
    s.vy += (900 - ((tension + damping) * dy) / length - s.vy * 1.5) * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    const target = clamp(dx * 0.08 - s.vx * 0.035, -12, 12);
    s.spin += ((target - s.angle) * 50 - s.spin * 12) * dt;
    s.angle += s.spin * dt;
    constrainMotion(s, rig);
  }
  return s;
}
export function isResting(s: Motion, r: Rig) {
  return (
    Math.abs(s.x - r.anchorX) < 0.08 &&
    Math.abs(s.y - r.length - 900 / 110) < 0.08 &&
    Math.hypot(s.vx, s.vy) < 0.2 &&
    Math.abs(s.angle) < 0.03 &&
    Math.abs(s.spin) < 0.05
  );
}

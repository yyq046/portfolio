export const TAU = Math.PI * 2;

export function orbitLayout(
  width: number,
  radiusX: number,
  radiusY: number,
  itemSize: number,
  depth: number,
) {
  const size = Math.max(64, Math.min(itemSize, (itemSize * width) / 760));
  const maxScale = 1 + Math.max(0, Math.min(depth, 1)) / 2;
  return {
    radiusX: Math.max(0, Math.min(radiusX, (width - size * maxScale - 48) / 2)),
    radiusY: Math.max(0, radiusY),
    size,
  };
}

export function orbitPose(
  angle: number,
  radiusX: number,
  radiusY: number,
  rotation: number,
  depth: number,
) {
  const turn = (rotation * Math.PI) / 180;
  const x = Math.cos(angle) * radiusX;
  const y = Math.sin(angle) * radiusY;
  const front = (Math.sin(angle) + 1) / 2;
  const d = Math.max(0, Math.min(depth, 1));
  return {
    x: x * Math.cos(turn) - y * Math.sin(turn),
    y: x * Math.sin(turn) + y * Math.cos(turn),
    scale: 1 - d / 2 + front * d,
    z: Math.round(front * 80) + 10,
  };
}

export function advanceOrbit(
  phase: number,
  elapsedMs: number,
  duration: number,
) {
  return (
    (phase +
      (Math.max(0, Math.min(elapsedMs, 50)) / (Math.max(1, duration) * 1000)) *
        TAU) %
    TAU
  );
}

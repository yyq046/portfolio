import assert from "node:assert/strict";
import {
  advanceOrbit,
  orbitLayout,
  orbitPose,
  TAU,
} from "../lib/orbit-motion.ts";

let checks = 0;
for (const width of [280, 320, 390, 600, 906, 1140, 1600]) {
  const layout = orbitLayout(width, 340, 80, 90, 0.6);
  const height = width <= 600 ? 320 : 400;
  for (let step = 0; step < 720; step++) {
    const angle = (step / 720) * TAU;
    const p = orbitPose(angle, layout.radiusX, layout.radiusY, -8, 0.6);
    assert.ok(Object.values(p).every(Number.isFinite));
    const extent = (layout.size * p.scale) / 2;
    assert.ok(
      Math.abs(p.x) + extent < width / 2,
      `Card clipped horizontally at ${width}px`,
    );
    assert.ok(
      Math.abs(p.y) + extent < height / 2,
      `Card clipped vertically at ${width}px`,
    );
    assert.ok(
      layout.size * p.scale >= 44,
      "Keep moving links large enough to select",
    );
    const repeat = orbitPose(
      angle + TAU,
      layout.radiusX,
      layout.radiusY,
      -8,
      0.6,
    );
    assert.ok(
      Math.abs(p.x - repeat.x) < 1e-8 && Math.abs(p.y - repeat.y) < 1e-8,
    );
  }
  const back = orbitPose(-Math.PI / 2, layout.radiusX, layout.radiusY, -8, 0.6);
  const front = orbitPose(Math.PI / 2, layout.radiusX, layout.radiusY, -8, 0.6);
  assert.ok(front.scale > back.scale && front.z > back.z);
  checks += 3;
}
let a = 0,
  b = 0;
for (let i = 0; i < 300; i++) a = advanceOrbit(a, 1000 / 30, 30);
for (let i = 0; i < 1200; i++) b = advanceOrbit(b, 1000 / 120, 30);
assert.ok(Math.abs(a - b) < 1e-8);
assert.ok(Math.abs(a - TAU / 3) < 1e-8);
assert.equal(advanceOrbit(1, 0, 30), 1);
assert.ok(
  advanceOrbit(1, 100000, 30) < 1.02,
  "A hidden-tab gap must not jump the orbit",
);
checks += 4;
console.log(
  `PASS ${checks} orbit checks: seven viewport widths, full-orbit bounds, 44px targets, front/back depth, continuity, 30-second speed and frame-rate independence.`,
);

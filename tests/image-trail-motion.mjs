import assert from "node:assert/strict";
import { sampleTrail, trailPlacement } from "../lib/image-trail-motion.ts";

let checks = 0;
const start = { x: 0, y: 0 };
assert.equal(sampleTrail(start, start, 80).points.length, 0);
assert.equal(sampleTrail(start, { x: 79, y: 0 }, 80).points.length, 0);
assert.deepEqual(sampleTrail(start, { x: 80, y: 0 }, 80).points, [
  { x: 80, y: 0 },
]);
checks += 3;
let anchor = start;
const incremental = [];
for (let distance = 10; distance <= 300; distance += 10) {
  const result = sampleTrail(
    anchor,
    { x: distance * 0.6, y: distance * 0.8 },
    80,
  );
  incremental.push(...result.points);
  anchor = result.anchor;
}
const single = sampleTrail(start, { x: 180, y: 240 }, 80).points;
assert.equal(incremental.length, single.length);
for (let i = 0; i < single.length; i++)
  assert.ok(
    Math.hypot(incremental[i].x - single[i].x, incremental[i].y - single[i].y) <
      1e-8,
  );
assert.equal(single.length, 3);
checks++;
const jump = sampleTrail(start, { x: 10000, y: 5000 }, 80);
assert.equal(
  jump.points.length,
  4,
  "Large jumps must not create hundreds of stamps",
);
assert.deepEqual(jump.anchor, { x: 10000, y: 5000 });
checks++;
for (const [width, height] of [
  [280, 500],
  [375, 500],
  [600, 500],
  [960, 500],
  [1440, 500],
]) {
  for (const point of [
    { x: -100, y: -100 },
    { x: 9999, y: 9999 },
    { x: width / 2, y: height / 2 },
  ]) {
    const placed = trailPlacement(point, width, height, 190);
    const half = placed.size / 2;
    assert.ok(placed.x >= half && placed.x + half <= width);
    assert.ok(placed.y >= half && placed.y + half <= height);
    assert.ok(placed.size <= 190);
  }
  checks++;
}
console.log(
  `PASS ${checks} image trail checks: distance threshold, slow/fast pointer consistency, bounded bursts and responsive image bounds.`,
);

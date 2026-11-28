import assert from "node:assert/strict";
import {
  activeItem,
  advanceGallery,
  cardPose,
  galleryLayout,
  itemOffset,
} from "../lib/circular-gallery-motion.ts";

let checks = 0;
for (const width of [320, 375, 600, 960, 1280, 1600]) {
  const height = width < 600 ? 480 : 560;
  for (const count of [1, 2, 4, 18]) {
    const layout = galleryLayout(width, height, count);
    assert.ok(layout.cardWidth > 0 && layout.cardWidth < width);
    assert.ok(layout.cardHeight > 0 && layout.cardHeight < height);
    for (let index = 0; index < count; index++) {
      const position = index * layout.step;
      assert.equal(
        activeItem(position, layout.step, count, layout.loop),
        index,
      );
      assert.ok(
        Math.abs(itemOffset(index, position, layout.step, count, layout.loop)) <
          1e-8,
      );
      for (let item = 0; item < count; item++) {
        const x = itemOffset(item, position, layout.step, count, layout.loop);
        const pose = cardPose(x, width, height, 3);
        assert.ok(Number.isFinite(pose.y) && Number.isFinite(pose.angle));
      }
    }
    // A wrapped card teleports only outside the viewport and its card extent.
    if (layout.loop)
      assert.ok((count * layout.step) / 2 > width / 2 + layout.cardWidth);
    checks++;
  }
  assert.deepEqual(cardPose(0, width, height, 3), { y: 0, angle: 0 });
  const left = cardPose(-width / 3, width, height, 3);
  const right = cardPose(width / 3, width, height, 3);
  assert.equal(left.y, right.y);
  assert.equal(left.angle, -right.angle);
  assert.deepEqual(cardPose(width, width, height, 0), { y: 0, angle: 0 });
  const inverted = cardPose(width / 3, width, height, -3);
  assert.equal(inverted.y, -right.y);
  checks++;
}
let slow = 0,
  fast = 0;
for (let i = 0; i < 30; i++) slow = advanceGallery(slow, 600, 0.05, 1000 / 30);
for (let i = 0; i < 120; i++)
  fast = advanceGallery(fast, 600, 0.05, 1000 / 120);
assert.ok(Math.abs(slow - fast) < 1e-8, "Easing must not depend on frame rate");
for (let i = 0; i < 600; i++) slow = advanceGallery(slow, 600, 0.05, 1000 / 60);
assert.equal(slow, 600);
assert.equal(advanceGallery(0, 600, 0.05, 16, true), 600);
assert.ok(advanceGallery(0, 600, 0.05, 60000) < 600);
checks += 4;
console.log(
  `PASS ${checks} gallery motion checks: six viewport sizes, sparse/full categories, arc symmetry, seam visibility, frame-rate independence, settling, reduced motion.`,
);

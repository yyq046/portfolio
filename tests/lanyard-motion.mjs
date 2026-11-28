import assert from "node:assert/strict";
import {
  advanceMotion,
  makeRig,
  restingMotion,
  isResting,
  constrainMotion,
} from "../lib/lanyard-motion.ts";
let checks = 0;
for (const [width, height] of [
  [260, 540],
  [400, 600],
  [600, 600],
]) {
  const rig = makeRig(width, height);
  const equilibrium = restingMotion(rig);
  const still = advanceMotion(equilibrium, rig, 1 / 60);
  assert.ok(
    Object.keys(equilibrium).every(
      (key) => Math.abs(still[key] - equilibrium[key]) < 1e-10,
    ),
  );
  checks++;
  for (const [offsetX, offsetY, vx, vy] of [
    [70, -120, 650, -650],
    [-70, 24, -650, 650],
    [0, -120, 0, 0],
  ]) {
    let s = {
      ...equilibrium,
      x: equilibrium.x + offsetX,
      y: equilibrium.y + offsetY,
      vx,
      vy,
    };
    constrainMotion(s, rig);
    for (let frame = 0; frame < 1800; frame++) {
      s = advanceMotion(s, rig, 1 / 60);
      assert.ok(Object.values(s).every(Number.isFinite));
      assert.ok(
        s.x >= rig.cardWidth / 2 + 18 && s.x <= width - rig.cardWidth / 2 - 18,
      );
      assert.ok(s.y >= 30 && s.y <= height - rig.cardHeight - 62);
    }
    assert.ok(isResting(s, rig), `Did not settle for ${width}px`);
    checks++;
  }
  let a = { ...equilibrium, vx: 180 },
    b = { ...a };
  for (let i = 0; i < 120; i++) a = advanceMotion(a, rig, 1 / 30);
  for (let i = 0; i < 480; i++) b = advanceMotion(b, rig, 1 / 120);
  assert.ok(Math.hypot(a.x - b.x, a.y - b.y) < 0.01);
  assert.ok(
    Object.values(advanceMotion({ ...a, vx: 650 }, rig, 10)).every(
      Number.isFinite,
    ),
  );
  checks += 2;
}
console.log(
  `PASS ${checks} lanyard motion checks: bounds, settling, frame-rate independence, long-frame recovery.`,
);

import test from "node:test";
import assert from "node:assert/strict";
import { layoutOrbit, plateSize, radii } from "./orbit-layout.ts";

test("numbered planets preserve the entire ordered queue at every plate size", () => {
  for (const count of [0, 1, 6, 45, 250, 5000]) {
    const topics = Array.from({ length: count }, (_, i) => i);
    for (const width of [180, 269, 270, 310, 380, 512, 780]) {
      for (const radius of [radii.day0, radii.day3, radii.weekly]) {
        const { groups, target, diameter, compact } = layoutOrbit(topics, radius, width);
        assert.deepEqual(groups.flat(), topics);
        assert.ok(groups.every((g) => g.length > 0));
        assert.ok(diameter <= target);
        if (compact) assert.ok(groups.length <= 1);
        else assert.ok(target <= ((radii.day3 - radii.day0) * width) / plateSize);
        if (groups.length > 1) {
          const separation = ((2 * radius * width) / plateSize) * Math.sin(Math.PI / groups.length);
          assert.ok(separation >= target);
        }
      }
    }
  }
});

test("larger orbits and wider devices expose more individual planets", () => {
  const topics = Array.from({ length: 100 }, (_, i) => i);
  const phone = layoutOrbit(topics, radii.day0, 360);
  assert.ok(phone.groups.length < layoutOrbit(topics, radii.weekly, 360).groups.length);
  assert.ok(phone.groups.length < layoutOrbit(topics, radii.day0, 640).groups.length);
});

test("individual planets shrink before the ring needs groups", () => {
  const topics = Array.from({ length: 8 }, (_, i) => i);
  const sparse = layoutOrbit(topics.slice(0, 2), radii.day0, 360);
  const full = layoutOrbit(topics, radii.day0, 360);
  assert.equal(full.groups.length, topics.length);
  assert.ok(full.diameter < sparse.diameter);
  assert.equal(full.target, sparse.target);
});

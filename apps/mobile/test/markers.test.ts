import assert from "node:assert/strict";
import test from "node:test";
import {
  locate,
  nearest,
  place,
  spread,
} from "../src/features/capture/review/markers";

test("dots stay whole at the edge and survive a round trip", () => {
  assert.deepEqual(place({ x: 0, y: 100 }, 300, 14), { x: 14, y: 286 });
  assert.deepEqual(locate(place({ x: 40, y: 55 }, 300, 14), 300), {
    x: 40,
    y: 55,
  });
  assert.deepEqual(locate({ x: -20, y: 900 }, 300), { x: 0, y: 100 });
});

test("crowded dots separate, even on one spot in a corner", () => {
  const dots = spread(
    Array.from({ length: 8 }, () => ({ x: 14, y: 14 })),
    28,
    280,
    14,
  );
  dots.forEach((a, i) => {
    assert.ok(a.x >= 14 && a.y >= 14 && a.x <= 266 && a.y <= 266);
    for (const b of dots.slice(i + 1))
      assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 20);
  });
});

test("dots with room are not moved, and a tap finds the closest", () => {
  const dots = [
    { x: 50, y: 50 },
    { x: 80, y: 50 },
  ];
  assert.deepEqual(spread(dots, 28, 300, 14), dots);
  assert.equal(nearest(dots, { x: 68, y: 52 }), 1);
});

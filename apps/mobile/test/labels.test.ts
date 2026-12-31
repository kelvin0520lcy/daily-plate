import assert from "node:assert/strict";
import test from "node:test";
import {
  arrange,
  brief,
  type Box,
} from "../src/features/capture/review/labels";
import { part, rulerGrams } from "../src/features/capture/review/ruler";
import { shares, spaced } from "../src/features/diary/ring";

// The foods of a nasi lemak, as percentages of the photo.
const plate = [
  ["Coconut rice", 55, 54],
  ["Fried chicken drumstick", 45, 30],
  ["Half boiled egg", 80, 33],
  ["Sambal", 21, 53],
  ["Fried anchovies", 84, 52],
  ["Roasted peanuts", 72, 74],
  ["Cucumber slices", 27, 76],
] as const;
const names = plate.map(([name]) => name);
const place = (side: number) =>
  plate.map(([, x, y]) => ({ x: (x / 100) * side, y: (y / 100) * side }));
const overlap = (a: Box, b: Box) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

test("names keep the food itself when they are shortened", () => {
  assert.equal(brief("Crispy fried shallots", 16), "Fried shallots");
  assert.equal(brief("Coconut rice", 9), "Rice");
  assert.equal(brief("Cucumber slices", 9), "Cucumber");
  assert.equal(brief("Rice, white, long-grain (cooked)", 16), "Rice");
  assert.equal(brief("Peanuts and anchovies", 16), "Peanuts");
  assert.equal(brief("Supercalifragilistic", 9), "Supercal…");
});

for (const [side, dot, size] of [
  [393, 26, 12.5],
  [320, 26, 12.5],
  [320, 26, 15.6],
  [280, 26, 12.5],
] as const)
  test(`every food on a crowded plate is named at ${side} wide, size ${size}`, () => {
    const dots = place(side);
    const blocked = [
      { x: side - 172, y: 0, w: 172, h: 64 },
      { x: 0, y: side - 78, w: 128, h: 78 },
    ];
    for (let first = 0; first < dots.length; first++) {
      const tags = arrange(dots, names, { side, dot, size, first, blocked });
      if (side >= 320) assert.equal(tags.filter(Boolean).length, 7);
      assert.ok(tags[first]);
      tags.forEach((tag, i) => {
        if (!tag) return;
        const { box } = tag;
        assert.ok(box.x >= 0 && box.x + box.w <= side);
        assert.ok(box.y >= 0 && box.y + box.h <= side);
        for (const b of blocked) assert.ok(!overlap(box, b));
        dots.forEach((d, j) => {
          if (i === j) return;
          assert.ok(
            !overlap(box, {
              x: d.x - dot / 2,
              y: d.y - dot / 2,
              w: dot,
              h: dot,
            }),
          );
          if (tags[j]) assert.ok(!overlap(box, tags[j].box));
        });
      });
    }
  });

test("a name with no room is left out instead of covering another food", () => {
  const dots = Array.from({ length: 20 }, (_, i) => ({
    x: 30 + (i % 5) * 28,
    y: 30 + Math.floor(i / 5) * 28,
  }));
  const tags = arrange(
    dots,
    dots.map(() => "Vegetables"),
    { side: 200, dot: 26, size: 12.5 },
  );
  assert.ok(tags.some((t) => !t));
  tags.forEach((tag, i) =>
    tags.forEach((other, j) => {
      if (tag && other && i !== j) assert.ok(!overlap(tag.box, other.box));
    }),
  );
});

test("the ruler rests on half, three quarters and all", () => {
  assert.equal(part(0.5, 215.58), 107.79);
  assert.equal(rulerGrams(157, 200, 300), 100);
  assert.equal(rulerGrams(243, 200, 300), 150);
  assert.equal(rulerGrams(318, 45, 67.5), 45);
  assert.equal(rulerGrams(200, 200, 300), 125);
  // Never nothing, and never past the end.
  assert.equal(rulerGrams(-40, 200, 300), 5);
  assert.equal(rulerGrams(9000, 200, 300), 300);
});

test("meals share the ring by calories, and never pass a full turn", () => {
  const half = shares([600, 400], 2000);
  assert.deepEqual(
    half.map((p) => Number(p.part.toFixed(3))),
    [0.3, 0.2],
  );
  assert.equal(half[1]!.from, half[0]!.part);
  const over = shares([1500, 1500], 2000);
  assert.ok(over.reduce((sum, p) => sum + p.part, 0) <= 1.0001);
  const ends = spaced([0.1, 0.11, 0.12], 0.08);
  for (let i = 1; i < ends.length; i++)
    assert.ok(ends[i]! - ends[i - 1]! >= 0.0799);
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { mealFrame } from "../src/platform/mealFrame";

function preview(top: number, side: number, left: number) {
  const data = new Uint8Array(160 * 350 * 4);
  for (let y = 0; y < 350; y++)
    for (let x = 0; x < 160; x++) {
      const food = x >= left && x < left + side && y >= top && y < top + side;
      data.set(
        food ? [150, 80, 40, 255] : [255, 248, 233, 255],
        4 * (y * 160 + x),
      );
    }
  return { data, width: 160, height: 350 };
}
test("a tall Daily Plate screenshot uses the inner square, including off-centre photos", () => {
  for (const top of [74, 105, 141]) {
    const f = mealFrame(preview(top, 142, 9), 640, 1400)!;
    assert.ok(f.originX >= 36 && f.originX <= 42);
    assert.ok(f.originY >= top * 4 && f.originY <= top * 4 + 6);
    assert.equal(f.height, f.width);
    assert.ok(f.width >= 556 && f.width <= 568);
  }
});
test("do not guess an inset for normal photos, blank pages or non-square blocks", () => {
  for (const im of [
    preview(0, 350, 0),
    preview(0, 0, 0),
    preview(75, 100, 30),
    preview(20, 142, 0),
  ])
    assert.equal(mealFrame(im, 640, 1400), undefined);
  assert.equal(mealFrame(preview(105, 142, 9), 640, 640), undefined);
});

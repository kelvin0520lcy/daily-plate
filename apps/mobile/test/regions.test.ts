import test from "node:test";
import assert from "node:assert/strict";
import { regionPoint } from "../src/features/capture/regions";
test("connected components exclude specks and holes without assuming a rectangular food", () => {
  const data = new Uint8Array(100 * 100 * 4);
  const add = (x: number, y: number) => {
    data[(100 * y + x) * 4] = 200;
  };
  for (let x = 10; x < 60; x++)
    for (let y = 20; y < 65; y++) if (x < 20 || x > 49 || y > 55) add(x, y);
  add(34, 40);
  const pin = regionPoint(
    { width: 100, height: 100, data },
    (r) => r > 100,
    { x: 34, y: 40 },
    25,
  );
  assert.ok(pin && (pin.x < 20 || pin.x >= 50 || pin.y >= 56));
  assert.equal(
    regionPoint(
      { width: 100, height: 100, data },
      (r) => r > 100,
      { x: 85, y: 80 },
      10,
    ),
    null,
  );
  assert.equal(
    regionPoint(
      { width: 100, height: 100, data },
      () => true,
      { x: 50, y: 50 },
      20,
    ),
    null,
  );
});

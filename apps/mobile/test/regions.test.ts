import test from "node:test";
import assert from "node:assert/strict";
import { regionPoint } from "../../../eval/legacy-pins/regions";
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

test("a lime pin prefers a compact yellow cut face over a green backdrop and never relocates onto a border band", async () => {
  const { locateFoods } = await import("../../../eval/legacy-pins/locateFoods");
  const data = new Uint8Array(100 * 100 * 4);
  const check = () =>
    locateFoods([{ name: "Lime", point: { x: 25, y: 58 } }], {
      width: 100,
      height: 100,
      data,
    })[0];
  for (let y = 66; y < 78; y++)
    for (let x = 0; x < 100; x++)
      data.set([162, 210, 46, 255], 4 * (y * 100 + x));
  assert.equal(check(), null);
  for (let y = 45; y < 54; y++)
    for (let x = 21; x < 30; x++)
      data.set([232, 190, 68, 255], 4 * (y * 100 + x));
  const p = check();
  assert.ok(p && p.x >= 21 && p.x < 30 && p.y >= 45 && p.y < 54);
});

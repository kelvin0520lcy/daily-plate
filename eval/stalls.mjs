// Table 2, doi:10.31246/mjn-2018-0113. All eight sites, in published order.
// Compare a single 2021 sample against the candidate median with each site
// omitted in turn. This is exploratory cross-validation, not a blind test.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const {
  localPortion,
} = require("../apps/mobile/src/features/capture/localPortion.ts");
const groups = [
  ["Char kway teow", 362, [540, 516, 401, 434, 472, 479, 339, 458], true],
  ["Fried carrot cake", 271, [284, 446, 331, 358, 310, 326, 260, 299], true],
  [
    "Roasted chicken rice",
    285,
    [316, 253, 365, 262, 306, 322, 307, 265],
    false,
  ],
  ["Laksa", 577, [637, 516, 405, 616, 571, 475, 596, 597], false],
];
function median(values) {
  const sorted = values.slice().sort((a, b) => a - b);
  return (
    (sorted[Math.floor((sorted.length - 1) / 2)] +
      sorted[Math.floor(sorted.length / 2)]) /
    2
  );
}
for (const [dish, sample, weights, adopt] of groups) {
  const error = (predict) =>
    weights.reduce((sum, x, i) => sum + Math.abs(x - predict(i)), 0) /
    weights.length;
  const baseline = error(() => sample);
  const candidate = error((i) =>
    median([sample, ...weights.filter((_, j) => j !== i)]),
  );
  const expected = adopt ? median([sample, ...weights]) : sample;
  const draft = localPortion(dish, [{ amount: 200 }, { amount: 100 }]).foods;
  assert.equal(Math.round(draft[0].amount + draft[1].amount), expected);
  console.log(
    dish,
    "· n =",
    weights.length,
    "· baseline MAE",
    baseline,
    "g · median MAE",
    candidate,
    "g · reference",
    expected,
    "g",
  );
}

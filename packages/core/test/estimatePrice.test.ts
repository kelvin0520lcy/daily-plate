import assert from "node:assert/strict";
import test from "node:test";
import { estimatePrice } from "../src/estimatePrice";

const cents = (...names: string[]) => estimatePrice(names).cents;

test("a meal is priced as the meal, not as the sweet or drink beside it", () => {
  assert.equal(
    cents("Nasi lemak with fried chicken and chocolate drink", "Cucumber"),
    500,
  );
  assert.equal(cents("Chicken rice", "Chocolate biscuit"), 425);
  assert.equal(cents("Laksa", "Iced tea"), 550);
});

test("a snack or drink on its own keeps its own price", () => {
  assert.equal(cents("Snickers bar"), 100);
  assert.equal(cents("Cookies, chocolate sandwich"), 100);
  assert.equal(cents("Chocolate milk drink"), 160);
  assert.equal(estimatePrice(["Something else"], "MYR").cents, 900);
});

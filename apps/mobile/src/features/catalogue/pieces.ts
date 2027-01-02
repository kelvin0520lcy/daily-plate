import type { Food } from "@diary/core";
import { dish } from "./dishes";
import { approved } from "./ingredients";
import { friedCuts, malaysianFood } from "./malaysian";
import { powder } from "./powders";
import { sameValues } from "./sameValues";

/** What people eat a number of, and what one of them weighs. */
export type Piece = {
  unit: string;
  units: string;
  grams: number;
  /** One is rarely a whole portion, so the number has to be asked. */
  several: boolean;
};

// Bowls, plates, cups and the like are a portion by themselves.
const plurals: Record<string, string> = {
  bar: "bars",
  bun: "buns",
  burger: "burgers",
  cone: "cones",
  piece: "pieces",
  roll: "rolls",
  sandwich: "sandwiches",
  slice: "slices",
  stick: "sticks",
  tablespoon: "tablespoons",
  tart: "tarts",
  wrap: "wraps",
};
/** Up to this weight, people usually have more than one. */
const small = 60;
const counted = (unit: string, units: string, grams: number): Piece => ({
  unit,
  units,
  grams,
  several: grams <= small,
});

// USDA's weights for large eggs, and one plain roti from PMC9739403.
const sourced: Record<string, [unit: string, units: string, grams: number]> = {
  173424: ["egg", "eggs", 50],
  173423: ["egg", "eggs", 46],
  171287: ["egg", "eggs", 50],
  174076: ["piece", "pieces", 84],
};
// A serving of satay is ten sticks, and the others are one piece.
const malaysian: Record<string, [unit: string, units: string, count: number]> =
  {
    "Chicken satay": ["stick", "sticks", 10],
    "Pisang goreng": ["piece", "pieces", 1],
    "Fried chicken": ["piece", "pieces", 1],
    ...Object.fromEntries(
      friedCuts.map(([cut]) => [
        "Fried chicken " + cut.toLowerCase(),
        ["piece", "pieces", 1],
      ]),
    ),
  };

/** One piece of a food that is counted, unless its values were edited. */
export function pieceOf(food: Food): Piece | undefined {
  if (food.source) {
    const known = approved(food) && sourced[food.source.id];
    return known ? counted(...known) : undefined;
  }
  const entry = dish(food);
  if (entry) {
    const units = plurals[entry.unit];
    return units ? counted(entry.unit, units, entry.grams) : undefined;
  }
  const label = powder(food);
  if (label)
    return { ...counted("scoop", "scoops", label.scoop), several: false };
  const name = food.name.replace(/ \(MyFCD\)$/, "");
  const reference = name === food.name ? undefined : malaysianFood(name);
  const known = malaysian[name];
  if (!known || !reference || !sameValues(reference, food)) return;
  const [unit, units, count] = known;
  return counted(unit, units, reference.amount / count);
}

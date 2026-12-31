import type { Food } from "@diary/core";
import { dish, servingLabel } from "./dishes";
import { approved, ingredient, shortName } from "./ingredients";
import { powder } from "./powders";

// The same food before and after cooking. Water leaves meat and enters rice,
// so 100 g of one is not 100 g of the other.
const pairs: [raw: number, cooked: number][] = [
  [171077, 171477],
  [173627, 172388],
  [173614, 172376],
  [173632, 172392],
  [171116, 171117],
  [171098, 171496],
  [171505, 171506],
  [172410, 172411],
  [174030, 171794],
  [174055, 168634],
  [168249, 168250],
  [168263, 168285],
  [167902, 167903],
  [174370, 172544],
  [175167, 175168],
  [173686, 171998],
  [175176, 175177],
  [171955, 171956],
  [174191, 175178],
  [175122, 174236],
  [171962, 171963],
  [175179, 175180],
  [168877, 168878],
  [169703, 169704],
  [169742, 168914],
  [169731, 169732],
  [168927, 168928],
  [169705, 171662],
  [172420, 172421],
  [173756, 173757],
  [170379, 169967],
  [168462, 168463],
  [170393, 170394],
  [169986, 170397],
  [169975, 169976],
  [169251, 169252],
  [170000, 170001],
];
type Sourced = Pick<Food, "source">;

/** The raw or cooked version of a food that has both. */
export function rawOrCooked(food: Sourced) {
  const id = Number(food.source?.id);
  const pair = pairs.find((ids) => ids.includes(id));
  if (!pair) return;
  const raw = pair[0] === id;
  const other = ingredient(pair[raw ? 1 : 0]);
  const dry = /, (?:dry|uncooked)$/.test(shortName(ingredient(pair[0])));
  const state = raw ? (dry ? "dry" : "raw") : "cooked";
  return { state, other };
}

const list = (words: string[]) =>
  words.length > 1
    ? words.slice(0, -1).join(", ") + " and " + words.at(-1)
    : words.join();

/** What to put on the scale, or how far to trust a typical value. */
export function weighing(food: Food) {
  const label = powder(food);
  if (label)
    return (
      "Typical of " +
      label.brands +
      " brands, which range from " +
      label.protein.join(" to ") +
      " g protein per 100 g. For your own tub, scan its barcode or label."
    );
  const known = dish(food);
  if (known)
    return known.madeOf
      ? "Estimated from a typical recipe, mainly " +
          list(known.madeOf) +
          ". Stalls differ."
      : "Typical values. Stalls and brands differ.";
  const pair = rawOrCooked(food);
  if (pair)
    return pair.state === "cooked"
      ? "These values are for the cooked weight."
      : "These values are for the " + pair.state + " weight, before cooking.";
}

/** Counts that are easier than a scale, for foods sold or served that way. */
export function scoops(food: Food) {
  const label = powder(food);
  if (label)
    return {
      description:
        "a " + label.scoop + " g scoop, though scoops differ between brands",
      choices: [0.5, 1, 1.5, 2].map((n) => ({
        label:
          { 0.5: "½ scoop", 1: "1 scoop", 1.5: "1½ scoops" }[n] ??
          n + " scoops",
        grams: label.scoop * n,
      })),
    };
  const known = dish(food);
  if (known) {
    const small = known.grams <= 60;
    return {
      description:
        "a typical " + known.unit + " of " + known.grams + " g, so adjust it",
      choices: (small ? [1, 2, 3, 4] : [0.5, 1, 1.5, 2]).map((n) => ({
        label: servingLabel(known.unit, n),
        grams: known.grams * n,
      })),
    };
  }
}

/** Values that come from a reference, so only the weight needs entering. */
export function isReference(food: Food) {
  return approved(food) || !!powder(food) || !!dish(food);
}

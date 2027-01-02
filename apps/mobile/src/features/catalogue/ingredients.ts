import foods from "./usda.json";
import { readable, type Food } from "@diary/core";
import { foodNames } from "./foodNames";
import { dish, dishes, dishWords } from "./dishes";
import { powders, powderWords } from "./powders";
import { fits, fitting, namesOf } from "./fit";
import { oneSpelling } from "./spellings";
const aliases: Record<string, string> = {
  白饭: "white rice",
  "nasi putih": "white rice",
  鸡胸肉: "chicken breast",
  ayam: "chicken",
  鸡蛋: "egg",
  telur: "egg",
  豆腐: "tofu",
  青菜: "pak-choi",
  sayur: "pak-choi",
  面: "noodles",
  mee: "noodles",
  米粉: "rice noodles",
  鱼: "fish",
  ikan: "fish",
  三文鱼: "salmon",
  鸡腿: "chicken thigh",
  牛肉: "beef",
  daging: "beef",
  猪肉: "pork",
  羊肉: "lamb",
  itik: "duck",
  虾: "prawns",
  udang: "prawns",
  牛奶: "milk",
  susu: "milk",
  豆浆: "soy milk",
  蛋白粉: "protein powder",
  pisang: "banana",
};
export function shortName(food: Pick<Food, "name" | "source">) {
  return food.source
    ? (foodNames[food.source.id]?.[0] ??
        food.name.split(/,\s*/).slice(0, 2).join(", "))
    : readable(food.name);
}
/** The name alone, without where its numbers come from. */
export function plainName(food: Pick<Food, "name" | "source">) {
  return shortName(food).replace(
    / \((?:MyFCD|SG study|recipe estimate)\)$/,
    "",
  );
}
// Lists need a name people can scan. Sources stay in the meal details.
export function mealTitle(items: Pick<Food, "name" | "source">[]) {
  const names = items.map(plainName);
  return names.length > 3
    ? names.slice(0, 2).join(", ") + " + " + (names.length - 2) + " more"
    : names.join(", ");
}
/** Where the numbers of a whole dish come from, for telling two apart. */
export function mealSource({
  recipe,
  memory,
  items,
}: {
  recipe?: true;
  /** Set when the portion is a guess from memory. */
  memory?: unknown;
  items: Pick<Food, "name" | "source">[];
}) {
  if (memory) return "from memory";
  if (recipe) return "recipe estimate";
  if (items.length !== 1) return undefined;
  const name = shortName(items[0]!);
  if (name.endsWith(" (SG study)")) return "Singapore study";
  if (name.endsWith(" (MyFCD)")) return "Malaysian food data";
}
export function ingredient(id: number): Food {
  const food = foods.find((f) => f.source.id === String(id));
  if (!food) throw Error("Missing ingredient");
  return { ...food, values: { ...food.values } };
}
// Read once. Every key press searches all of them.
const index = [
  ...foods.map((food) => ({ food, words: foodNames[food.source.id]?.[1] })),
  ...powders.map((food) => ({ food, words: powderWords(food) })),
  ...dishes.map((food) => ({ food, words: dishWords(food) })),
].map(({ food, words }) => ({
  food: food as Food,
  name: shortName(food),
  names: namesOf(shortName(food), [food.name, words].join(" ")),
  prepared: !!dish(food),
}));
/** Words from the names on offer, for correcting misspelt searches. */
export const searchWords = [
  ...new Set(index.flatMap(({ names }) => names.text.split(/[^\p{L}]+/u))),
];
/** What was typed in lower case, or the English name for it. */
export function wantedName(query: string) {
  const key = query.trim().toLowerCase();
  return Object.hasOwn(aliases, key) ? aliases[key]! : key;
}
// What people mean by a word that also starts the names of other foods.
const everyday: Record<string, string> = {
  egg: "boiled egg",
  rice: "white rice",
  milk: "whole milk",
  bread: "white bread",
  potato: "boiled potato",
  apple: "apple peeled",
};
/** Whether the food is what was typed, and not only something like it. */
export function isNamed(food: Food, query: string) {
  const one = (text: string) => oneSpelling(text).replace(/s$/, "");
  const wanted = one(wantedName(query));
  return one(plainName(food)) === (everyday[wanted] ?? wanted);
}
const uncooked = /\b(?:raw|dry|dried|uncooked)\b/i;
/**
 * Every food that fits, with its place in the list. Raw and dry foods follow
 * the ready-to-eat ones unless asked for, because most weights are taken at the
 * table.
 */
export function rankedFoods(query: string) {
  const term = wantedName(query);
  const fit = fitting(term);
  return index.flatMap(({ food, name, names, prepared }) => {
    const level = fit(names);
    if (level === fits.none) return [];
    if (level === fits.exact || isNamed(food, query))
      return [{ food, rank: fits.exact }];
    const rank =
      uncooked.test(name) && !uncooked.test(term)
        ? Math.max(level, fits.also) + 0.7
        : // "Egg" means an egg before it means an egg tart.
          prepared
          ? Math.max(level, fits.words) + 0.5
          : level;
    return [{ food, rank }];
  });
}
/** Closest names first. */
export function search(query: string): Food[] {
  return rankedFoods(query)
    .sort((a, b) => a.rank - b.rank)
    .slice(0, 12)
    .map(({ food }) => ({ ...food, values: { ...food.values } }));
}
export function exactIngredient(name: string) {
  const key = name.trim().toLowerCase();
  if (!key) return;
  const matches = foods.filter(
    (f) => f.name.toLowerCase() === key || shortName(f).toLowerCase() === key,
  );
  if (matches.length === 1) return ingredient(Number(matches[0]!.source.id));
  const typical = [...powders, ...dishes].find(
    (f) => f.name.toLowerCase() === key,
  );
  if (typical) return { ...typical, values: { ...typical.values } };
}
export function approved(food: Food) {
  return (
    !!food.source &&
    food.source.license === "CC0" &&
    food.source.dataset === "USDA SR Legacy 2018" &&
    food.basis === 100 &&
    foods.some(
      (f) =>
        f.source.id === food.source!.id &&
        f.source.revision === food.source!.revision &&
        f.name === food.name &&
        Object.keys({ ...f.values, ...food.values }).every(
          (key) => Reflect.get(f.values, key) === Reflect.get(food.values, key),
        ),
    )
  );
}
export * from "./regional";

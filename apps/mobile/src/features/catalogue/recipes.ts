import {
  recipe,
  distribute,
  servings,
  type Food,
  type Order,
} from "@diary/core";
import {
  ingredient,
  exactIngredient,
  regionalNames,
  regionalSearch,
  searchWords,
  servingGrams,
  regionalFood,
  dishKey,
  weightSource,
  malaysianFood,
  search,
} from "./ingredients";
import { respell } from "./spelling";
import { oneSpelling } from "./spellings";
type Portion = [number | "kaya", number];
const rice: Portion = [168878, 180],
  chicken: Portion = [171477, 110],
  oil: Portion = [172336, 9],
  soy: Portion = [174278, 10],
  egg: Portion = [173423, 50],
  greens: Portion = [170391, 75],
  noodles: Portion = [168914, 200],
  prawn: Portion = [175180, 60],
  coffee: Portion = [171881, 210],
  tea: Portion = [173227, 210],
  condensed: Portion = [171275, 35],
  evaporated: Portion = [171276, 35],
  sugar: Portion = [169655, 12];
const dishes: [string, Portion[]][] = [
  [
    "hainanese chicken rice|chicken rice|鸡饭|海南鸡饭|海南鸡肉饭",
    [rice, chicken, [168409, 35], oil, soy],
  ],
  ["nasi ayam", [[168878, 175], [172388, 100], [168409, 35], oil, soy]],
  [
    "nasi lemak|椰浆饭",
    [rice, [170172, 45], [173424, 50], [173807, 20], [168409, 35], oil],
  ],
  [
    "cai fan|cai png|economic rice|mixed rice|杂菜饭|nasi campur",
    [rice, chicken, greens, egg, oil],
  ],
  [
    "fried rice|thai fried rice|yangzhou fried rice|nasi goreng|炒饭|hokkien fried rice",
    [rice, egg, prawn, oil, soy],
  ],
  ["char kway teow|炒粿条", [noodles, egg, prawn, [169138, 45], oil, soy]],
  [
    "fried noodles|chow mein|mee goreng",
    [[169732, 200], egg, greens, [169138, 45], oil, soy],
  ],
  [
    "curry mee|mee kari|mi kari|咖喱面",
    [[169732, 180], [170172, 60], [174290, 45], [169138, 35], prawn],
  ],
  [
    "mi kari ayam|mee kari ayam|chicken curry noodles",
    [
      [169732, 170],
      [172388, 80],
      [170172, 60],
      [174290, 40],
      [169138, 35],
      [173424, 25],
    ],
  ],
  ["laksa|叻沙", [noodles, [170172, 70], prawn, [173424, 50], [174290, 45]]],
  [
    "duck rice|roast duck rice|nasi itik panggang|烧鸭饭",
    [rice, [172411, 100], greens, soy],
  ],
  [
    "claypot chicken rice|hainanese curry rice",
    [rice, [172388, 110], greens, oil, soy],
  ],
  [
    "chicken curry|kari ayam|咖喱鸡|butter chicken|ayam masak merah",
    [[172388, 130], [170172, 60], oil],
  ],
  ["omelette|omelet|scrambled eggs", [[172187, 110]]],
  [
    "kaya toast",
    [
      [167532, 60],
      [173410, 10],
      ["kaya", 20],
    ],
  ],
  [
    "kaya toast set",
    [
      [167532, 60],
      [173410, 10],
      ["kaya", 20],
      [173424, 100],
    ],
  ],
  ["french toast", [[167532, 60], [171265, 30], [173410, 10], egg]],
  ["chicken sandwich", [[167532, 65], chicken, [168431, 25]]],
  [
    "greek salad|salad",
    [
      [168431, 100],
      [170457, 60],
      [168409, 50],
      [171413, 12],
    ],
  ],
  [
    "spaghetti aglio e olio",
    [
      [168912, 190],
      [171413, 15],
      [169230, 5],
    ],
  ],
  ["char siu", [[168250, 130], soy, [169655, 10]]],
  // One piece weighs 84 g going by the street food survey in PMC9739403,
  // which gives its sodium per piece and per 100 g.
  ["roti canai|roti prata|roti kosong", [[174076, 84]]],
  // Hot kopitiam cups of about 250 ml. The milk and sugar are set so that the
  // sugar lands near the figures Singapore's health board publishes.
  ["kopi", [coffee, condensed]],
  ["kopi siu dai", [coffee, [171275, 25]]],
  ["kopi c", [coffee, evaporated, sugar]],
  ["kopi c kosong", [coffee, evaporated]],
  ["kopi o", [coffee, sugar]],
  ["teh tarik|teh", [tea, condensed]],
  ["teh siu dai", [tea, [171275, 25]]],
  ["teh c", [tea, evaporated, sugar]],
  ["teh c kosong", [tea, evaporated]],
  ["teh o", [tea, sugar]],
];
// Use the same ingredient breakdown for every spelling of a study dish.
const recipes = new Map<string, Portion[]>();
for (const [names, ingredients] of dishes) {
  for (const name of names.split("|")) recipes.set(dishKey(name), ingredients);
}
export const menu = [
  ...new Set([
    ...dishes.flatMap(([names]) => names.split("|")),
    ...regionalNames,
  ]),
];
const vocabulary = [
  ...new Set([...menu.flatMap((name) => name.split(/[\s-]+/)), ...searchWords]),
].filter((word) => word.length > 3);
/** Dishes whose name holds what was typed, in any of its usual spellings. */
export function matchingNames(term: string) {
  const wanted = oneSpelling(term);
  return menu.filter(
    (name) => name.includes(term) || oneSpelling(name).includes(wanted),
  );
}
/** Corrects spelling only when the query finds nothing as typed. */
export function correctQuery(query: string) {
  const term = query.trim().toLowerCase();
  if (matchingNames(term).length || search(term).length) return query;
  return respell(term, vocabulary);
}
export function estimate(name: string, orders: Order[]): Food[] {
  const key = name.trim().toLowerCase();
  if (!key) return [];
  const saved = orders.find((o) => o.title.toLowerCase() === key);
  if (saved)
    return servings(saved).map((f) => ({ ...f, values: { ...f.values } }));
  const recipe = recipes.get(dishKey(key));
  if (recipe)
    return recipe.map(([id, amount]) => ({
      ...(id === "kaya" ? malaysianFood(id)! : ingredient(id)),
      amount,
    }));
  const regional = regionalFood(key);
  if (regional) return [regional];
  const exact = exactIngredient(key);
  return exact ? [exact] : [];
}

export function recipeNote(dish: string) {
  const key = dishKey(dish).toLowerCase();
  if (/nasi lemak/.test(key))
    return "Check the toppings. Sambal and anchovies may be missing.";
  if (/laksa|kari|curry mee|curry noodles|咖喱面/.test(key))
    return "Seasoning or broth may be missing. Check the paste and how much soup you drank.";
  if (key === "kaya toast set")
    return "Includes two eggs. Add drinks separately.";
  if (key === "kaya toast")
    return "Toast, butter and kaya only. Choose the set for eggs.";
  if (/^(?:kopi|teh)\b/.test(key))
    return "Stalls differ. Change the milk or sugar to match your cup.";
  if (/^roti\b/.test(key))
    return "One plain piece. Add curry, dhal, egg or sugar separately.";
  return "Seasoning or sauces may be missing. Check the ingredients.";
}
type DishMatch = Food & {
  ingredients?: Food[];
  note?: string;
  weightSource?: string;
};
// A manual choice represents one whole dish. Match the camera's portion
// distribution exactly and keep incomplete nutrients absent.
export function manualDishes(query: string): DishMatch[] {
  const term = query.trim().toLowerCase();
  if (!term) return [];
  const references = regionalSearch(term);
  const matches = matchingNames(term).sort(
    (a, b) => Number(b === term) - Number(a === term),
  );
  const seen = new Set<string>();
  const templates: DishMatch[] = [];
  for (const name of matches) {
    const key = dishKey(name);
    if (!recipes.has(key) || seen.has(key)) continue;
    seen.add(key);
    const foods = estimate(name, []);
    const basis =
      servingGrams(name) ?? foods.reduce((sum, food) => sum + food.amount, 0);
    const grams = distribute(
      foods.map((food) => food.amount),
      String(basis),
    );
    if (!grams) continue;
    const title =
      name.slice(0, 1).toUpperCase() + name.slice(1) + " (recipe estimate)";
    const ingredients = foods.map((food, i) => ({
      ...food,
      amount: grams[i]!,
    }));
    const { values } = recipe(title, ingredients, basis, basis);
    templates.push({
      name: title,
      basis,
      amount: basis,
      values,
      ingredients,
      note: recipeNote(name),
      weightSource: weightSource(name),
    });
    if (templates.length >= 3) break;
  }
  return recipes.has(dishKey(term))
    ? [...templates.slice(0, 1), ...references, ...templates.slice(1)]
    : [...references, ...templates];
}

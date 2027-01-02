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
  rankedRegional,
  rankedFoods,
  wantedName,
  searchWords,
  servingGrams,
  regionalFood,
  dishKey,
  weightSource,
  malaysianFood,
  search,
} from "./ingredients";
import { riceBowls, bowlNamed, bowlsMatching } from "./riceBowls";
import { fits, fitting, namesOf } from "./fit";
import { respell } from "./spelling";
import { oneSpelling } from "./spellings";
// A USDA record, or the name of a prepared part such as "Laksa gravy".
type Portion = [number | string, number];
const rice: Portion = [168878, 180],
  chicken: Portion = [171477, 110],
  oil: Portion = [172336, 9],
  soy: Portion = [174278, 10],
  egg: Portion = [173423, 50],
  greens: Portion = [170391, 75],
  coffee: Portion = [171881, 210],
  tea: Portion = [173227, 210],
  condensed: Portion = [171275, 35],
  evaporated: Portion = [171276, 35],
  sugar: Portion = [169655, 12];
const dishes: [string, Portion[]][] = [
  [
    "hainanese chicken rice|chicken rice|鸡饭|海南鸡饭|海南鸡肉饭",
    [
      [168878, 268],
      [171477, 105],
      [168409, 12],
      [172336, 23],
      // Stands in for the salted stock the rice is cooked in.
      [174278, 16],
    ],
  ],
  [
    "nasi ayam",
    [[168878, 175], [172388, 100], [168409, 35], oil, [174278, 14]],
  ],
  [
    "nasi lemak|椰浆饭",
    [
      ["Coconut rice", 230],
      ["fried chicken", 70],
      [173424, 45],
      ["Sambal", 20],
      ["Fried anchovies", 5],
      [173807, 8],
      [168409, 17],
    ],
  ],
  [
    "cai fan|cai png|economic rice|mixed rice|杂菜饭|nasi campur",
    [
      [168878, 200],
      [172388, 60],
      [170391, 80],
      [173423, 45],
      ["Curry gravy", 35],
      [172336, 9],
      [174278, 8],
    ],
  ],
  [
    "fried rice|thai fried rice|yangzhou fried rice|nasi goreng|炒饭|hokkien fried rice",
    [
      [168878, 290],
      [173423, 35],
      [175180, 20],
      [172336, 21],
      [174278, 18],
    ],
  ],
  [
    "char kway teow|炒粿条",
    [
      [168914, 205],
      [169732, 145],
      [173423, 25],
      [175180, 15],
      [169138, 15],
      [172336, 30],
      [174278, 24],
      [169655, 12],
    ],
  ],
  [
    "fried noodles|chow mein|mee goreng",
    [
      [169732, 250],
      [173423, 30],
      [170391, 40],
      [169138, 25],
      [172336, 17],
      [174278, 36],
      [169655, 5],
    ],
  ],
  [
    "curry mee|mee kari|mi kari|咖喱面",
    [
      [169732, 170],
      ["Curry gravy", 215],
      [172451, 25],
      [175180, 25],
      [169138, 35],
    ],
  ],
  [
    "mi kari ayam|mee kari ayam|chicken curry noodles",
    [
      [169732, 160],
      ["Curry gravy", 160],
      [172388, 55],
      [172451, 15],
      [169138, 20],
    ],
  ],
  [
    "laksa|叻沙",
    [
      [168914, 300],
      ["Laksa gravy", 150],
      [175180, 65],
      [172451, 35],
      [173424, 27],
    ],
  ],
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
    [
      [172388, 120],
      ["Curry gravy", 80],
      [172336, 5],
    ],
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
    "greek salad",
    [
      [168431, 60],
      [170457, 80],
      [168409, 50],
      [173420, 35],
      [171413, 12],
    ],
  ],
  [
    "salad",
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
for (const { name, also, rice: grams, toppings } of riceBowls) {
  for (const key of [name, ...also])
    recipes.set(key, [[168878, grams], ...toppings]);
}
export const menu = [
  ...new Set([
    ...dishes.flatMap(([names]) => names.split("|")),
    ...riceBowls.flatMap(({ name, also }) => [name, ...also]),
    ...regionalNames,
  ]),
];
/** A sourced ingredient, or a prepared part looked up by its name. */
function part(id: number | string) {
  const food =
    typeof id === "number"
      ? ingredient(id)
      : (malaysianFood(id) ?? exactIngredient(id));
  if (!food) throw Error("Missing part " + id);
  return food;
}
const vocabulary = [
  ...new Set([...menu.flatMap((name) => name.split(/[\s-]+/)), ...searchWords]),
].filter((word) => word.length > 3);
/** How well a dish fits, by the closest of its names. */
function closeness(term: string) {
  const fit = fitting(term);
  return (name: string) => {
    const bowl = riceBowls.find((bowl) => bowl.name === name);
    return Math.min(
      ...[name, ...(bowl?.also ?? [])].map((each) => fit(namesOf(each))),
    );
  };
}
/**
 * Dishes whose name holds what was typed, in any of its usual spellings. The
 * closest come first.
 */
export function matchingNames(term: string) {
  const wanted = oneSpelling(term);
  const level = closeness(term);
  const names = menu.filter(
    (name) =>
      !bowlNamed(name) &&
      (name.includes(term) || oneSpelling(name).includes(wanted)),
  );
  return [...names, ...bowlsMatching(term)]
    .map((name) => ({ name, level: level(name) }))
    .sort((a, b) => a.level - b.level)
    .map(({ name }) => name);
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
      ...part(id),
      amount,
    }));
  const regional = regionalFood(key);
  if (regional) return [regional];
  const exact = exactIngredient(key);
  return exact ? [exact] : [];
}

export function recipeNote(dish: string) {
  const key = dishKey(dish).toLowerCase();
  if (bowlNamed(key))
    return "The rice is listed by itself, so you can change how much you ate.";
  if (/nasi lemak/.test(key))
    return "Includes fried chicken, egg, sambal and anchovies. Remove what you didn’t have.";
  if (/laksa|kari|curry mee|curry noodles|咖喱面/.test(key))
    return "Includes the gravy. Lower it if you left some behind.";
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
function rankedDishes(query: string) {
  const term = query.trim().toLowerCase();
  if (!term) return [];
  const references = rankedRegional(term);
  const level = closeness(term);
  const seen = new Set<string>();
  const templates: { food: DishMatch; level: number }[] = [];
  for (const name of matchingNames(term)) {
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
      food: {
        name: title,
        basis,
        amount: basis,
        values,
        ingredients,
        note: recipeNote(name),
        weightSource: weightSource(name),
      },
      level: level(name),
    });
    if (templates.length >= 3) break;
  }
  const found: { food: DishMatch; level: number }[] = recipes.has(dishKey(term))
    ? [...templates.slice(0, 1), ...references, ...templates.slice(1)]
    : [...references, ...templates];
  return found.sort((a, b) => a.level - b.level);
}
export function manualDishes(query: string): DishMatch[] {
  return rankedDishes(query).map(({ food }) => food);
}
/**
 * Foods and dishes in one list. The food that was named comes first, then
 * plain foods with those words, then dishes with them, then names that only
 * hold them inside another word. Once a name is typed in full, the last ones
 * are left out: "boiled egg" is not an eggplant.
 */
export function findFoods(query: string): { food: DishMatch; whole?: true }[] {
  // "Mee" also finds noodles, after the dishes that are called mee.
  const other = wantedName(query) !== query.trim().toLowerCase();
  const all = [
    ...rankedDishes(query).map(({ food, level }) => ({
      food,
      whole: true as const,
      rank:
        level === fits.exact
          ? level
          : Math.max(level, fits.words) - (other ? 1.5 : 0) + 0.4,
    })),
    ...rankedFoods(query)
      .sort((a, b) => a.rank - b.rank)
      .slice(0, 12),
  ].sort((a, b) => a.rank - b.rank);
  const named = all[0]?.rank === fits.exact;
  return all.filter(({ rank }) => !named || rank < fits.partly);
}

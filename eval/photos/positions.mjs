// Check whether ingredient positions land on the right food, using the
// hand-drawn outlines in FoodSeg103.
//
//   node eval/photos/positions.mjs --split held --list
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

const meat = [46, 47, 48, 49, 50, 51, 54];
// The first pattern that fits a name gives the outline classes it may sit on.
// Meats share one group because annotators often disagree on the animal.
const classes = [
  [/sauce|dip|gravy|mayo|dressing|sambal|condiment/, [52]],
  [/rice(?! noodle| vermi)/, [66]],
  [
    /noodle|pasta|spaghetti|linguine|vermicelli|fettuc|macaroni|orzo|penne/,
    [64, 65],
  ],
  [/egg(?!plant)|omelet/, [24]],
  [/eggplant|aubergine/, [69]],
  [/shrimp|prawn/, [56]],
  [/tofu/, [68]],
  [/fish|salmon|tuna|cod\b/, [54, 50]],
  [
    /beef|steak|pork|chicken|bacon|ham\b|meat|turkey|duck|lamb|sausage|cutlet|patty|chop/,
    meat,
  ],
  [/carrot/, [84]],
  [/broccoli|gai lan/, [87, 77]],
  [/cauliflower/, [72]],
  [/tomato/, [73]],
  [/cucumber/, [82]],
  [/potato|fries|chips/, [70, 3]],
  [/corn\b/, [59]],
  [/lettuce|greens|salad|spinach|bok|kale/, [80, 77, 102, 91]],
  [/cabbage/, [91]],
  [/asparagus/, [85]],
  [/celery/, [88]],
  [/mushroom|shiitake/, [97, 98, 100, 101]],
  [/spring onion|scallion|leek/, [76]],
  [/onion|shallot/, [93]],
  [/green bean|french bean|long bean/, [95, 96]],
  [/snap pea|snow pea/, [90, 95]],
  [/sprout/, [92]],
  [/pepper|chill?i|capsicum/, [94]],
  [/lemon|lime/, [37]],
  [/orange|mandarin/, [44]],
  [/bread|bun\b|roll|toast|baguette|sandwich|tortilla/, [58]],
  [/coriander|cilantro|herb|parsley|mint|basil/, [89]],
];
function allowed(name) {
  const head = name.toLowerCase().split(/ with | in /)[0];
  const found = classes.filter(([pattern]) => pattern.test(head));
  // "Peas and carrots" may point at either food.
  return (head.includes(" and ") ? found : found.slice(0, 1)).flatMap(
    ([, ids]) => ids,
  );
}

/** "hit", "miss", "none" without a position, or null if it can't be judged. */
export function locate(item, cells) {
  const side = Math.sqrt(cells.length);
  const targets = allowed(item.name).filter((id) => cells.includes(id));
  if (!targets.length) return null;
  if (!item.point) return "none";
  const cell = (percent) =>
    Math.min(side - 1, Math.floor((percent / 100) * side));
  const x = cell(item.point.x),
    y = cell(item.point.y);
  // Allow two cells, about the radius of the dot on screen.
  for (let v = Math.max(0, y - 2); v <= Math.min(side - 1, y + 2); v++)
    for (let u = Math.max(0, x - 2); u <= Math.min(side - 1, x + 2); u++)
      if (targets.includes(cells[v * side + u])) return "hit";
  return "miss";
}

function main() {
  const { values: args } = parseArgs({
    options: {
      split: { type: "string", default: "dev" },
      list: { type: "boolean", default: false },
    },
  });
  const here = new URL(".", import.meta.url);
  const data = new URL("../data/", here);
  const read = (url) => JSON.parse(readFileSync(url, "utf8"));
  const outlines = read(new URL("outlines.json", data));
  const cases = read(new URL("foodseg.json", here)).filter(
    (c) => c.split === args.split,
  );
  for (const run of readdirSync(new URL("runs/", data)).sort()) {
    const count = { hit: 0, miss: 0, none: 0 };
    const misses = [];
    for (const { id } of cases) {
      const file = new URL("runs/" + run + "/" + id + ".json", data);
      if (!existsSync(file)) continue;
      for (const item of read(file).result?.items ?? []) {
        const verdict = locate(item, outlines[id]);
        if (verdict) count[verdict]++;
        if (verdict === "miss") misses.push(id + " " + item.name);
      }
    }
    const placed = count.hit + count.miss;
    if (!placed) continue;
    console.log(run, count, Math.round((count.hit / placed) * 100) + "% hit");
    if (args.list) misses.forEach((miss) => console.log("  " + miss));
  }
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) main();

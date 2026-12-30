import type { Food } from "@diary/core";

// Household measures from USDA SR Legacy. Tamari is a density proxy for
// plain soy sauce only. Preserve the original nutrient source in every case.
const measures = {
  oil: { label: "Cooking oil", tsp: 4.5, tbsp: 14 },
  soy: { label: "Soy sauce", tsp: 6, tbsp: 18 },
};
type Kind = keyof typeof measures;
function kind(name: string): Kind | undefined {
  if (/^(?:canola |cooking )?oil$/i.test(name.trim())) return "oil";
  if (/^(?:soy sauce|tamari)$/i.test(name.trim())) return "soy";
}
function match(food: Food) {
  if (food.batch || food.barcode) return;
  if (food.source)
    return food.source.id === "172336"
      ? "oil"
      : food.source.id === "174278"
        ? "soy"
        : undefined;
  return kind(food.name);
}
export function spoonGuide(food: Food) {
  const k = match(food);
  if (!k) return;
  const m = measures[k];
  return {
    description:
      k === "oil"
        ? "oil eaten, excluding oil left in the pan (canola reference)"
        : "plain soy sauce eaten (tamari reference)",
    choices: [
      { label: "½ tsp", grams: m.tsp / 2 },
      { label: "1 tsp", grams: m.tsp },
      { label: "2 tsp", grams: 2 * m.tsp },
      { label: "1 tbsp", grams: m.tbsp },
    ],
  };
}
export function spoonAdjustments(
  text: string,
  foods: Food[],
  items: { confidence: string; preparation: string }[],
) {
  if (
    /\b(?:or|between|to|per|each|no|less|more|without|unclear|unknown|leftover\w*|shared|batch|pack\w*|remaining|added to pan)\b/i.test(
      text,
    )
  )
    return;
  const changes = new Map<number, number>();
  const notes: string[] = [];
  const pattern =
    /(?:^|[;,]\s*|\band\s+)(?:about\s+|roughly\s+)?(½|0\.5|1|2)\s*(tsp|tbsp|teaspoons?|tablespoons?)\.?\s+(?:of\s+)?((?:canola |cooking )?oil|soy sauce|tamari)(?=\s*(?:[;,.]|$|\band\b))/gi;
  const cues = Array.from(text.matchAll(pattern));
  if (
    !cues.length ||
    cues.length !==
      (text.match(/(?:tsp|tbsp|teaspoons?|tablespoons?)\b/gi) ?? []).length
  )
    return;
  for (const [, count, unit, name] of cues) {
    const k = kind(name!)!;
    const ids = foods.flatMap((food, i) => (match(food) === k ? [i] : []));
    if (ids.length !== 1) return;
    const i = ids[0]!,
      item = items[i]!;
    if (
      changes.has(i) ||
      item.confidence === "low" ||
      /dark|sweet|blend|mix|dilut|marinad|leftover|glaze/i.test(
        item.preparation,
      )
    )
      return;
    const grams =
      (count === "½" ? 0.5 : Number(count)) *
      measures[k][/^(tbsp|table)/i.test(unit!) ? "tbsp" : "tsp"];
    const current = foods[i]!.amount;
    if (grams < current * 0.65 || grams > current * 1.5) return;
    changes.set(i, grams);
    if (grams !== current)
      notes.push(
        measures[k].label + " from " + current + " g to " + grams + " g",
      );
  }
  if (notes.length)
    return {
      foods: foods.map((f, i) =>
        changes.has(i) ? { ...f, amount: changes.get(i)! } : f,
      ),
      note:
        "Adjusted " +
        notes.join(" and ") +
        ", using typical spoon weights. Check the amount you ate.",
    };
}

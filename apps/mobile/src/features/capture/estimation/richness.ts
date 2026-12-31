import { massError, type Food } from "@diary/core";

/**
 * How oily or saucy the plate looked next to a usual one. The factors are
 * rounded from how much stalls differ: fat in Chinese takeaway dishes
 * (doi.org/10.3390/ijerph22010121) and sodium at Malaysian stalls
 * (PMC9739403). Using them for a single food, or a curry, is an assumption.
 */
export const richness = { less: 0.75, normal: 1, extra: 1.3 };
export type Richness = keyof typeof richness;

/** "Own" foods are oil or gravy listed by themselves. */
type Carrier = "own oil" | "own gravy" | "oil" | "gravy";
export type Plated = {
  food: Food;
  /** How it was cooked, as written by the scan. */
  detail?: string;
  /** Chosen or entered by the person, so it stays as it is. */
  fixed?: boolean;
};

// These would match below without carrying the oil or gravy of the dish.
const ignored =
  /\b(?:(?:air[- ]?|not |un|without |no )(?:fried|oil|gravy|sauce)|(?:soy|soya|chill?i|tomato|hot|fish) sauce|\w*nuts?)\b/gi;
// "Oil, canola" and "Sesame oil", but not "Sardines in oil".
const ownOil = /^oil\b|\boil$/i;
const ownGravy = /\b(?:gravy|sauce|sambal|kuah)$/i;
const gravy =
  /\b(?:curry|kari|gulai|rendang|laksa|lemak|masala|sambal|gravy|sauce|kuah|coconut rice)\b/i;
const oily =
  /\b(?:fried|goreng|tumis|crispy|battered|tempura|char k[wu][ae]y teow)\b/i;

function carrier({ food, detail = "", fixed }: Plated): Carrier | undefined {
  if (fixed || food.barcode || food.batch || /saved recipe/i.test(detail))
    return;
  const name = food.name
    .replace(/\s*\(.*?\)/g, "")
    .replace(ignored, "")
    .trim();
  if (!/\b(?:in|with)\b/i.test(name)) {
    if (ownOil.test(name)) return "own oil";
    if (ownGravy.test(name)) return "own gravy";
  }
  if (/\b\w*nuts?\b/i.test(food.name)) return;
  const all = name + ", " + detail.replace(ignored, "");
  return gravy.test(all) ? "gravy" : oily.test(all) ? "oil" : undefined;
}

/**
 * What each food carries. Oil or gravy listed by itself is already counted
 * once, so it changes in place of the foods it belongs to.
 */
export function carriers(plate: Plated[]) {
  const all = plate.map(carrier);
  const oil = all.includes("own oil");
  const sauce = oil || all.includes("own gravy");
  return all.map((c) =>
    (c === "oil" && oil) || (c === "gravy" && sauce) ? undefined : c,
  );
}

/** What to call the choice, or undefined when it does not fit the plate. */
export function richnessTitle(found: (Carrier | undefined)[]) {
  const oil = found.some((c) => c?.endsWith("oil"));
  const sauce = found.some((c) => c?.endsWith("gravy"));
  if (oil && sauce) return "Oil and gravy";
  return oil ? "Oil" : sauce ? "Gravy" : undefined;
}

const round = (n: number) => Math.round(n * 100) / 100;

/** The same weight of a food with less or more fat, and salt for gravy. */
export function enrich(food: Food, carries: "oil" | "gravy", level: Richness) {
  const factor = richness[level];
  const { fat, saturatedFat, sodium, energy } = food.values;
  const values = { ...food.values };
  if (fat !== undefined) {
    values.fat = round(fat * factor);
    if (energy !== undefined)
      values.energy = round(energy + 9 * fat * (factor - 1));
  }
  if (saturatedFat !== undefined)
    values.saturatedFat = round(saturatedFat * factor);
  if (carries === "gravy" && sodium !== undefined)
    values.sodium = round(sodium * factor);
  if (factor === 1 || massError(food.basis, values)) return food;
  // The numbers no longer come straight from the reference.
  const { source: _source, ...rest } = food;
  return { ...rest, values };
}

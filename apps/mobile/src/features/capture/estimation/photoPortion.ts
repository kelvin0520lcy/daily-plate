import { soupPortion } from "./soupPortion";
import { spoonAdjustments } from "./seasoning";
import type { Food } from "@diary/core";
import type { Result } from "@diary/contracts";
import { suggestions } from "../model";
import { localPortion } from "./localPortion";
import { cupMeasure } from "./household";
import { includesDish } from "./checks";

const cups: Record<string, number> = {
  "¼": 0.25,
  "1/4": 0.25,
  "⅓": 1 / 3,
  "1/3": 1 / 3,
  "2/3": 2 / 3,
  "⅔": 2 / 3,
  "0.75": 0.75,
  "0.25": 0.25,
  "1.25": 1.25,
  "1¼": 1.25,
  "½": 0.5,
  "1/2": 0.5,
  "0.5": 0.5,
  "¾": 0.75,
  "3/4": 0.75,
  "1": 1,
  one: 1,
  "1.5": 1.5,
  "1½": 1.5,
  "2": 2,
};
function cupCue(text: string) {
  if (
    (text.match(/\bcups?\b/gi) ?? []).length !== 1 ||
    /\b(net|label|pack\w*|wrapper|leftovers?|per|each|between|unclear|unknown)\b/i.test(
      text,
    )
  )
    return;
  const match = /(?:^|\s)(\S+)\s+cups?\b(.*)$/i.exec(text);
  if (
    !match ||
    /(?:\d|[-–—/]|\b(?:to|or))\s*$/i.test(text.slice(0, match.index))
  )
    return;
  const unit = match[1]!.toLowerCase();
  if (!Object.hasOwn(cups, unit)) return;
  const rest = match[2]!.trim().replace(/^of\s+/i, "");
  return { n: cups[unit]!, rest };
}
function describes(food: Food, rest: string, solo: boolean) {
  if (/\bor\s+(?!\d+(?:\.\d+)?\s*g\b)/i.test(rest)) return false;
  if (solo && /^(?:$|[,;.]|or \d+(?:\.\d+)?\s*g\b)/i.test(rest)) return true;
  const kind = food.source?.id;
  if (kind === "168878" || kind === "169704") {
    const m =
      /^(?:cooked |steamed )?(?:(white|brown) )?rice\b(?!\s*(?:noodles?|cakes?|and beans|porridge|congee|soup|pudding|balls?)\b)/i.exec(
        rest,
      );
    return (
      !!m &&
      (!m[1] || m[1].toLowerCase() === (kind === "168878" ? "white" : "brown"))
    );
  }
  if (kind === "168914") return /^(?:cooked )?rice noodles?\b/i.test(rest);
  if (kind === "168917") return /^(?:cooked )?quinoa\b/i.test(rest);
  if (kind === "171477")
    return /^(?:diced|chopped) (?:roasted )?chicken breast\b/i.test(rest);
  if (kind === "169967") return /^chopped boiled broccoli\b/i.test(rest);
  return /^scrambled eggs?\b/i.test(rest);
}

// The model estimates volume too. Use a food-specific mass only for a clear,
// bounded cue. Never compound this with a regional plate-size adjustment.
export function photoPortion(
  result: Extract<Result, { mode: "plate" }>,
  personal: Food[],
) {
  const rows = suggestions(result, personal);
  const raw = rows.map((r) => r.food);
  const dish = result.dish ?? "";
  const text = result.portion ?? "";
  const base = { rows, raw, foods: raw, note: undefined as string | undefined };
  if (/(?:tsp|tbsp|teaspoons?|tablespoons?)\b/i.test(text)) {
    if (includesDish(raw, dish)) return base;
    return { ...base, ...spoonAdjustments(text, raw, result.items) };
  }
  if (/\bcups?\b/i.test(text)) {
    const soup = soupPortion(result, raw);
    if (soup) return { ...base, ...soup };
    const cue = cupCue(text);
    if (!cue || includesDish(raw, dish)) return base;
    const candidates = raw.flatMap((food, i) => {
      const measure = cupMeasure(food);
      if (!measure || !describes(food, cue.rest, raw.length === 1)) return [];
      return [
        { i, measure, grams: Math.round(measure.cup * cue.n * 100) / 100 },
      ];
    });
    if (candidates.length !== 1) return base;
    const { i, measure, grams } = candidates[0]!;
    const current = raw[i]!.amount;
    if (
      result.items[i]!.confidence === "low" ||
      grams === current ||
      grams < current * 0.65 ||
      grams > current * 1.5
    )
      return base;
    return {
      ...base,
      foods: raw.map((f, j) => (i === j ? { ...f, amount: grams } : f)),
      note:
        "Changed the " +
        measure.description +
        " from " +
        current +
        " g to " +
        grams +
        " g, using the USDA weight for a cup.",
    };
  }
  return {
    ...base,
    ...localPortion(
      dish,
      raw,
      [text, ...result.items.flatMap((i) => [i.name, i.preparation])].join(" "),
    ),
  };
}

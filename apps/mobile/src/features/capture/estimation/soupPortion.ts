import type { Food } from "@diary/core";
import type { Result } from "@diary/contracts";
import { isBroth } from "./broth";
import { distribute } from "./measurement";

type Plate = Extract<Result, { mode: "plate" }>;

// USDA SR28 06419 prepared chicken noodle soup. This is a volume
// plausibility check only. Never borrow the reference's nutrient profile.
const gramsPerCup = 248;
// Match one whole bowl with an explicit volume. Free text after a semicolon
// may describe recognition uncertainty, never another size or component.
const bowl =
  /^(?:1|one) (?:(?:medium|regular) )?bowl,? (?:about |roughly |approximately )?(\d(?:\.\d{1,2})?)(?:\s*(?:-|–|—|to)\s*(\d(?:\.\d{1,2})?))? cups?(?: (?:total|of soup))?\.?$/i;
export function soupPortion(result: Plate, raw: Food[]) {
  const dish = result.dish?.trim() ?? "";
  if (
    !/^(?:(?:chicken|pork|seafood|beef|fish|mixed|clear|rice|egg) )*noodle soup$/i.test(
      dish,
    )
  )
    return;
  const [size, ...other] = (result.portion ?? "").trim().split(";");
  if (
    other.length > 1 ||
    (other.length === 1 &&
      !/^exact [a-z ]+ uncertain\.?$/i.test(other[0]!.trim()))
  )
    return;
  const match = bowl.exec(size!.trim());
  if (!match) return;
  const low = Number(match[1]),
    high = Number(match[2] ?? match[1]);
  if (low < 1 || high < low || high > 4 || high - low > 1) return;
  const liquids = result.items.filter((i) => isBroth(i.name));
  if (
    liquids.length !== 1 ||
    liquids[0]!.confidence === "low" ||
    !result.items.some((i) => /\bnoodles?\b/i.test(i.name)) ||
    result.items.some((i) =>
      /\b(soup|bread|side|cream|coconut|packaged|fried rice)\b/i.test(i.name),
    ) ||
    raw.some((f) => f.batch || f.barcode)
  )
    return;
  const sum = raw.reduce((n, f) => n + f.amount, 0);
  const upper = Math.round(high * gramsPerCup);
  // Leave modest differences alone and never cut more than a quarter.
  // Larger disagreements are too ambiguous for automatic scaling.
  if (sum <= upper * 1.1 || upper < sum * 0.75) return;
  const amounts = distribute(
    raw.map((f) => f.amount),
    String(upper),
  );
  if (!amounts) return;
  return {
    foods: raw.map((food, i) => ({ ...food, amount: amounts[i]! })),
    note:
      "Adjusted the whole bowl from " +
      Math.round(sum) +
      " g to " +
      upper +
      " g, based on up to " +
      high +
      " cups of soup at about 248 g per cup. Check the bowl size.",
  };
}

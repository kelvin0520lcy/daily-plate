import type { ComponentType } from "react";
export type Camera = ComponentType<{
  read?: (code: string) => void;
  photo?: (image: string) => void;
}>;
import type { Mode, Result } from "@diary/contracts";
import { sourceFor, miniature } from "./estimation/source";
import type { Food, Values } from "@diary/core";
import type { Share } from "./estimation/broth";
import type { Richness } from "./estimation/richness";

/** A label found online. Drinks are often printed per 100 mL. */
export type Product = Food & { volume?: true };
/** Finds a barcode online. Undefined when it has no usable label there. */
export type ProductLookup = (
  barcode: string,
  signal: AbortSignal,
) => Promise<Product | undefined>;
export type Position = { x: number; y: number } | null;
export type Guess = { name: string; score: number };
/** Changes made to the portions of a photo estimate. */
export interface Edits {
  served: {
    id: number;
    food: Food;
    /** The food before a change for oil or gravy. */
    usual?: Food;
    /** Chosen by the person, so oil and gravy leave it alone. */
    fixed?: boolean;
    detail?: string;
    uncertain?: boolean;
    point?: Position;
    grams: string;
    whole: number;
  }[];
  share: Share;
  rich: Richness;
  previous?: Pick<Edits, "served" | "share" | "rich">;
  unknownPrice: boolean;
}
/** One photo and its result, with everything needed to show it again. */
export interface Analysis {
  photo: string;
  dishHint: string;
  foods: Food[];
  guesses: Guess[];
  title: string;
  alternative?: string;
  original?: Food[];
  portion: string;
  uncertain: boolean[];
  points: Position[];
  details: string[];
  message: string;
  /** Why the last scan gave no result. The person picks what happens next. */
  stopped: string;
  cloud: boolean;
  query: string;
}
/** A photo meal in progress. Changing its shape needs a new draft format. */
export interface PhotoWork {
  analysis: Analysis;
  cost: string;
  keep: boolean;
  edits?: Edits;
}
export type ScanQuota = { limit: number; used: number };
export type Login = ((
  email: string,
  password: string,
  signal: AbortSignal,
) => Promise<Scanner>) & {
  quota?: (signal: AbortSignal) => Promise<ScanQuota | null>;
  resume?: () => Scanner | undefined;
  signOut?: () => void;
  authorize?: (signal: AbortSignal) => Promise<string>;
  expire?: () => void;
};
export type Scanner = ((
  mode: Mode,
  image: string,
  signal: AbortSignal,
  hint?: string,
) => Promise<Result>) & {
  /** Renews the sign-in, so that doesn't use up the scan's own time. */
  prepare?: (signal: AbortSignal) => Promise<void>;
};
export function suggestions(result: Result, personal: Food[]) {
  if (result.mode === "label") {
    const values: Values = {};
    const printed = {
      energy: result.energyKcal,
      protein: result.proteinG,
      sodium: result.sodiumMg,
      fat: result.fatG,
      carbs: result.carbsG,
      fibre: result.fibreG,
      sugar: result.sugarG,
      saturatedFat: result.saturatedFatG,
    };
    for (const [key, n] of Object.entries(printed))
      if (n !== null) Object.assign(values, { [key]: n });
    return [
      {
        food: {
          name: result.name,
          basis: result.basis,
          amount: result.basis,
          values,
        } as Food,
        note: "Printed per " + result.basis + " g. Check every value.",
      },
    ];
  }
  return result.items.map((item) => {
    const dish = result.items.length === 1 ? (result.dish?.trim() ?? "") : "";
    const match = sourceFor(item, personal, dish);
    const name =
      miniature.test(dish) &&
      dish.toLowerCase().includes(item.name.toLowerCase())
        ? dish
        : item.name;
    const food: Food = match
      ? { ...match.food, amount: item.grams }
      : {
          name,
          basis: 100,
          amount: item.grams,
          values: {
            ...(item.sodiumMgPer100 != null
              ? { sodium: item.sodiumMgPer100 }
              : {}),
            ...(item.fibrePer100 != null ? { fibre: item.fibrePer100 } : {}),
            ...(item.sugarPer100 != null &&
            item.sugarPer100 <= (item.carbsPer100 ?? 100)
              ? { sugar: item.sugarPer100 }
              : {}),
            ...(item.saturatedFatPer100 != null &&
            item.saturatedFatPer100 <= (item.fatPer100 ?? 100)
              ? { saturatedFat: item.saturatedFatPer100 }
              : {}),
            ...(item.carbsPer100 != null ? { carbs: item.carbsPer100 } : {}),
            ...(item.fatPer100 != null ? { fat: item.fatPer100 } : {}),
            ...(item.kcalPer100 !== null ? { energy: item.kcalPer100 } : {}),
            ...(item.proteinPer100 !== null
              ? { protein: item.proteinPer100 }
              : {}),
          },
        };
    return {
      food,
      origin: match?.origin ?? "GPT estimate",
      note:
        item.name +
        ", " +
        item.preparation +
        ", " +
        item.confidence +
        " confidence" +
        (item.alternative ? ", possibly " + item.alternative : ""),
    };
  });
}
export function regionalHint(dish: string, items: string[]) {
  const clues = items.join(" ").toLowerCase();
  if (
    !/lemak/i.test(dish) &&
    /\brice\b(?! (?:noodles?|cakes?|vermicelli|crackers?))/.test(clues) &&
    /sambal/.test(clues) &&
    /anchov|ikan bilis|peanut/.test(clues)
  )
    return "Nasi lemak";
  if (
    !/rice (?:cake|cube)/.test(clues) &&
    !/laksa/i.test(dish) &&
    /noodle|mee|vermicelli/.test(clues) &&
    /coconut/.test(clues) &&
    /curry|chili|chilli/.test(clues)
  )
    return "Laksa";
  if (
    !/bakso/i.test(dish) &&
    /\bmeatballs?\b/.test(clues) &&
    /\b(?:noodles?|mee|mie)\b/.test(clues) &&
    /\b(?:broth|soup)\b/.test(clues) &&
    !/spaghetti|pasta|tomato/.test(clues)
  )
    return "Mee bakso";
  if (
    !/lontong/i.test(dish) &&
    /\brice (?:cakes?|cubes?)\b/.test(clues) &&
    /coconut/.test(clues) &&
    /vegetables?|cabbage|long beans?/.test(clues)
  )
    return "Lontong sayur";
  return undefined;
}
// The service answers within about 27 seconds. Giving up sooner would lose a
// scan that has already been counted and paid for.
const scanLimit = 32000;
const signInLimit = 10000;
// Android stops timers while another app is open. A limit that ends late may
// meet a reply that has arrived but hasn't been read yet.
const lateBy = 1000;
const catchUp = 5000;

export async function timedScan(
  scan: Scanner,
  mode: Mode,
  image: string,
  controller: AbortController,
  hint?: string,
) {
  const { signal } = controller;
  async function within<T>(ms: number, late: string, work: () => Promise<T>) {
    let stop = () => {};
    let timer: ReturnType<typeof setTimeout> | undefined;
    const ended = new Promise<never>((_, reject) => {
      stop = () => reject(Error("Cancelled"));
      signal.addEventListener("abort", stop, { once: true });
      const giveUp = () => {
        reject(Error("Scan: " + late));
        controller.abort();
      };
      const due = Date.now() + ms;
      timer = setTimeout(() => {
        if (Date.now() - due < lateBy) giveUp();
        else timer = setTimeout(giveUp, catchUp);
      }, ms);
    });
    try {
      return await Promise.race([
        ended,
        // A cancel in the same moment must win over sending anything.
        Promise.resolve().then(() => {
          if (signal.aborted) throw Error("Cancelled");
          return work();
        }),
      ]);
    } finally {
      clearTimeout(timer);
      signal.removeEventListener("abort", stop);
    }
  }
  const { prepare } = scan;
  if (prepare)
    await within(signInLimit, "Couldn’t reach the scan service.", () =>
      prepare(signal),
    );
  return within(scanLimit, "The scan took too long.", async () =>
    hint ? scan(mode, image, signal, hint) : scan(mode, image, signal),
  );
}

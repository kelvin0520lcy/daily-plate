import { spoonGuide } from "./seasoning";
import type { Food } from "@diary/core";
import { dish, scoops } from "../../catalogue/model";

// USDA SR Legacy (April 2018), food_portion.csv. Measures apply only
// to the specific prepared food. See docs/phases/phase-11.md for the archive.
type Measure = { cup: number; description: string };
const measures: Record<string, Measure> = {
  168878: { cup: 158, description: "cooked white rice" },
  169704: { cup: 202, description: "cooked brown rice" },
  168914: { cup: 176, description: "cooked rice noodles" },
  168917: { cup: 185, description: "cooked quinoa" },
  171477: { cup: 140, description: "diced roasted chicken breast" },
  169967: { cup: 156, description: "chopped boiled broccoli" },
  172187: { cup: 220, description: "scrambled eggs" },
};
export function cupMeasure(food: Food) {
  if (food.batch) return;
  const id = food.source?.id;
  if (id && Object.hasOwn(measures, id)) return measures[id];
  if (!food.source && /^scrambled eggs?$/i.test(food.name.trim()))
    return measures["172187"];
}
export function portionGuide(food: Food) {
  const spoons = spoonGuide(food);
  if (spoons) return spoons;
  // The guide credits USDA, which is not where the dish servings come from.
  const powder = dish(food) ? undefined : scoops(food);
  if (powder) return powder;
  const measure = cupMeasure(food);
  if (measure)
    return {
      description: measure.description,
      choices: (
        [
          ["¼ cup", 0.25],
          ["½ cup", 0.5],
          ["1 cup", 1],
          ["1½ cups", 1.5],
        ] as const
      ).map(([label, n]) => ({ label, grams: measure.cup * n })),
    };
  const id = food.source?.id;
  const eggs: Record<string, number> = { 173424: 50, 173423: 46, 171287: 50 };
  const egg = id && Object.hasOwn(eggs, id) ? eggs[id] : undefined;
  if (egg)
    return {
      description: "large eggs without shells",
      choices: [1, 2, 3].map((n) => ({
        label: n === 1 ? "1 egg" : n + " eggs",
        grams: egg * n,
      })),
    };
}

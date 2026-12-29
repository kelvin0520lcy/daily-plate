import type { Food } from "@diary/core";
// Malaysian Food Composition Database 1997, IDs 213023, 221013 and
// 222016. Edible grams, nutrients per 100 g. See docs/build-28.md.
const entries = [
  {
    aliases: ["pisang goreng", "goreng pisang", "banana fritter"],
    amount: 65,
    name: "Pisang goreng",
    values: {
      energy: 198,
      protein: 2,
      fat: 4.4,
      carbs: 37.5,
      sodium: 83,
      fibre: 0.2,
    },
    serving: "1 banana fritter",
  },
  {
    aliases: [
      "bihun goreng",
      "fried bee hoon",
      "mee hoon goreng",
      "mee-hoon goreng",
      "fried rice vermicelli",
      "炒米粉",
    ],
    amount: 170,
    name: "Bihun goreng",
    values: {
      energy: 173,
      protein: 4.3,
      fat: 6.7,
      carbs: 23.9,
      sodium: 425,
      fibre: 0.2,
    },
    serving: "1 plate",
  },
  {
    aliases: ["chicken satay", "satay ayam", "sate ayam", "chicken sate"],
    amount: 150,
    name: "Chicken satay",
    values: {
      energy: 243,
      protein: 18.9,
      fat: 12.9,
      carbs: 12.7,
      sodium: 135,
      fibre: 1.9,
    },
    serving: "10 sticks without sauce",
  },
];
const lookup = (dish: string) =>
  entries.find((e) => e.aliases.includes(dish.trim().toLowerCase()));
export const malaysianNames = entries.flatMap((e) => e.aliases);
export function malaysianFood(dish: string): Food | undefined {
  const row = lookup(dish);
  if (row)
    return {
      name: row.name + " · MyFCD",
      amount: row.amount,
      basis: 100,
      values: { ...row.values },
    };
}
export function malaysianServing(dish: string) {
  const row = lookup(dish);
  if (row)
    return (
      "Malaysian reference · " +
      row.serving +
      " (" +
      row.amount +
      " g). Adjust to your serving."
    );
}

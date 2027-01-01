import type { Food } from "@diary/core";
// Malaysian Food Composition Database 1997, IDs 213023, 221013 and
// 222016. Edible grams, nutrients per 100 g. See docs/releases/build-28.md.
// MyFCD 222012 provides the generic fried chicken composition. The
// Indonesian photo atlas (F.1–F.5) supplies only the edible piece weights.
// MyFCD lists far less sodium for fried chicken, satay and pisang goreng than
// stalls measured in 2022, so theirs is from Haron et al., PMC9739403.
export const friedCuts = [
  ["Upper breast", 100, "dada atas"],
  ["Large breast", 170, "dada montok"],
  ["Thigh", 100, "paha atas"],
  ["Drumstick", 70, "paha bawah"],
  ["Wing", 60, "sayap"],
] as const;
const friedValues = {
  energy: 283,
  protein: 22.4,
  fat: 19.9,
  carbs: 3.6,
  fibre: 0,
  sodium: 465,
};
const entries = [
  {
    aliases: ["fried chicken", "炸鸡", "ayam goreng", "crispy fried chicken"],
    amount: 90,
    name: "Fried chicken",
    values: friedValues,
    serving: "1 piece without bone",
  },
  ...friedCuts.map(([cut, amount, local]) => ({
    aliases: [
      "fried chicken " + cut.toLowerCase(),
      "ayam goreng tepung " + local,
    ],
    name: "Fried chicken " + cut.toLowerCase(),
    amount,
    values: friedValues,
    serving: "1 piece without bone",
    atlas: true,
  })),
  // MyFCD 107003 gives composition only. 20 g is an editable spread estimate.
  {
    aliases: ["kaya", "seri kaya"],
    amount: 20,
    name: "Kaya",
    values: {
      energy: 261,
      protein: 2.2,
      fat: 2.8,
      carbs: 56.7,
      fibre: 0,
      sodium: 24,
    },
    serving: "estimated spread",
  },
  {
    aliases: ["pisang goreng", "goreng pisang", "banana fritter"],
    amount: 65,
    name: "Pisang goreng",
    values: {
      energy: 198,
      protein: 2,
      fat: 4.4,
      carbs: 37.5,
      sodium: 160,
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
      sodium: 395,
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
      name: row.name + " (MyFCD)",
      amount: row.amount,
      basis: 100,
      values: { ...row.values },
    };
}
export function malaysianServing(dish: string) {
  const row = lookup(dish);
  if (row)
    return (
      ("atlas" in row
        ? "Weight from an Indonesian photo atlas, nutrition from MyFCD: "
        : "Malaysian reference: ") +
      row.serving +
      " (" +
      row.amount +
      " g). Adjust to your serving."
    );
}

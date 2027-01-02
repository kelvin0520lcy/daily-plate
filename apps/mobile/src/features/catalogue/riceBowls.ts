/**
 * Japanese dishes served on rice. The rice is a food of its own, because how
 * much of it was eaten changes the calories most. 250 g is a regular bowl at
 * Japanese chains and a curry plate has 300 g.
 */
type Bowl = {
  name: string;
  /** Other names people type, which all lead to this one. */
  also: string[];
  rice: number;
  /** Foods from tools/dishes.txt or USDA records, in grams. */
  toppings: [string | number, number][];
};
const sauce: [string, number] = ["Japanese curry sauce", 200];

export const riceBowls: Bowl[] = [
  {
    name: "japanese curry",
    also: ["japanese curry rice", "kare raisu", "curry raisu", "日式咖喱饭"],
    rice: 300,
    toppings: [sauce],
  },
  {
    name: "chicken katsu curry",
    also: [
      "katsu curry",
      "chicken katsu curry rice",
      "japanese curry chicken katsu",
      "tori katsu curry",
      "鸡排咖喱饭",
    ],
    rice: 300,
    toppings: [["Chicken katsu", 130], sauce],
  },
  {
    name: "tonkatsu curry",
    also: ["pork katsu curry", "japanese curry pork katsu", "猪排咖喱饭"],
    rice: 300,
    toppings: [["Tonkatsu", 130], sauce],
  },
  {
    name: "prawn katsu curry",
    also: ["ebi katsu curry", "ebi fry curry", "炸虾咖喱饭"],
    rice: 300,
    toppings: [["Breaded prawn", 90], sauce],
  },
  {
    name: "hayashi rice",
    also: ["hashed beef rice", "牛肉烩饭"],
    rice: 300,
    toppings: [["Hayashi sauce", 200]],
  },
  {
    name: "gyudon",
    also: ["gyu don", "gyuu don", "japanese beef bowl", "beef don", "牛丼"],
    rice: 250,
    toppings: [["Gyudon topping", 135]],
  },
  {
    name: "butadon",
    also: ["buta don", "japanese pork bowl", "pork don", "豚丼"],
    rice: 250,
    toppings: [["Butadon topping", 130]],
  },
  {
    name: "oyakodon",
    also: ["oyako don", "chicken and egg don", "亲子丼", "親子丼"],
    rice: 250,
    toppings: [["Oyakodon topping", 220]],
  },
  {
    name: "katsudon",
    also: ["katsu don", "tonkatsu don", "pork katsu don", "カツ丼", "猪排丼"],
    rice: 250,
    toppings: [["Katsudon topping", 240]],
  },
  {
    name: "chicken katsudon",
    also: ["chicken katsu don", "chicken cutlet don", "鸡排丼"],
    rice: 250,
    toppings: [["Chicken katsudon topping", 240]],
  },
  {
    name: "tendon",
    also: ["ten don", "tempura don", "天丼"],
    rice: 250,
    toppings: [["Tendon topping", 155]],
  },
  {
    name: "unadon",
    also: ["una don", "unagi don", "unaju", "eel rice", "鳗鱼饭"],
    rice: 250,
    toppings: [["Grilled eel", 120]],
  },
  {
    name: "chicken teriyaki don",
    also: ["teriyaki don", "teriyaki chicken rice", "照烧鸡饭"],
    rice: 250,
    toppings: [["Teriyaki chicken topping", 140]],
  },
  {
    name: "chicken karaage don",
    also: ["karaage rice", "唐扬鸡丼"],
    rice: 250,
    toppings: [
      ["Chicken karaage", 120],
      [171009, 10],
    ],
  },
  {
    name: "yakiniku don",
    also: ["yakiniku rice", "烤肉丼"],
    rice: 250,
    toppings: [["Yakiniku beef", 120]],
  },
  {
    name: "salmon don",
    also: ["salmon sashimi don", "sake don", "三文鱼丼"],
    rice: 250,
    toppings: [
      ["Salmon sashimi", 100],
      [174278, 12],
    ],
  },
  {
    name: "mentai salmon don",
    also: ["salmon mentai don", "mentaiko salmon rice", "明太子三文鱼丼"],
    rice: 250,
    toppings: [["Mentai salmon", 130]],
  },
  {
    name: "teriyaki salmon don",
    also: ["salmon teriyaki don", "salmon teriyaki rice"],
    rice: 250,
    toppings: [["Salmon teriyaki", 120]],
  },
  {
    name: "tuna don",
    also: ["tekkadon", "tekka don", "maguro don", "鉄火丼"],
    rice: 250,
    toppings: [
      ["Tuna sashimi", 100],
      [174278, 12],
    ],
  },
  {
    name: "kaisendon",
    also: ["kaisen don", "chirashi don", "chirashi sushi", "海鲜丼"],
    rice: 250,
    toppings: [["Kaisendon topping", 165]],
  },
];

const names = new Map(
  riceBowls.flatMap(({ name, also }) =>
    [name, ...also].map((n) => [n, name] as const),
  ),
);
/** The main name of a rice bowl, from any of its names. */
export const bowlNamed = (name: string) => names.get(name);

const words = (text: string) => text.toLowerCase().split(/[\s,/-]+/);
const index = riceBowls.map(({ name, also, rice }) => ({
  name,
  // A curry comes on a plate, so nobody calls it a donburi.
  known: words([name, ...also, rice === 250 ? "donburi" : ""].join(" ")),
}));
// On its own, such a word means the food and not a bowl made with it.
const plain =
  "beef chicken egg japanese pork prawn rice salmon sushi tuna".split(" ");
/** Takes the words in any order, as in "curry katsu" or "gyu don". */
export function bowlsMatching(term: string) {
  const typed = words(term).filter(Boolean);
  if (typed.length === 1 && plain.some((word) => word.startsWith(typed[0]!)))
    return [];
  return index
    .filter(({ known }) =>
      typed.every((word) =>
        known.some((k) =>
          // Chinese names have no spaces to split at.
          /^[a-z]/.test(word) ? k.startsWith(word) : k.includes(word),
        ),
      ),
    )
    .map(({ name }) => name);
}

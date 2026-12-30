import { kcalFromKj, type Food } from "@diary/core";
// Yeo et al., Foods 2021, 10, 1659. See docs/phases/phase-7.md for units and attribution.
// Tables 1–3 use kJ and g per 100 g. Tables 7–9 report sodium per portion.
// Join by dish, not table position (the Malay tables use different orders).
type Sample = [
  names: string,
  grams: number,
  kj: number,
  protein: number,
  fat: number,
  carbs: number,
  sodium: number,
];
const samples: Sample[] = [
  [
    "Steamed chicken rice|chicken rice|hainanese chicken rice|海南鸡饭|海南鸡肉饭|鸡饭",
    412,
    789,
    9.3,
    7.4,
    21.2,
    638,
  ],
  [
    "Roasted chicken rice|roast chicken rice|烧鸡饭",
    285,
    768,
    8.3,
    6.3,
    23.4,
    489,
  ],
  [
    "Char kway teow|char kuay teow|char kuey teow|char koay teow|炒粿条",
    362,
    762,
    4,
    6.3,
    27.4,
    929,
  ],
  [
    "Yang Zhou fried rice|yangzhou fried rice|扬州炒饭",
    388,
    746,
    5.8,
    4.9,
    27.7,
    1046,
  ],
  ["Fried carrot cake|chai tow kway|炒菜头粿", 271, 732, 9, 11.5, 8.9, 427],
  ["Sin Chew bee hoon|星洲米粉", 386, 689, 6.6, 5.2, 22.7, 932],
  [
    "Minced meat mee pok|mee pok bak chor mee|肉脞面薄",
    383,
    677,
    8.3,
    6.9,
    16.6,
    1041,
  ],
  ["Economical mee goreng", 350, 677, 3.5, 2.2, 31.9, 1575],
  ["Lor mai kai|loh mai kai|糯米鸡", 354, 646, 4.2, 1.7, 30.6, 1154],
  ["Laksa|katong laksa|叻沙", 577, 639, 8, 5.3, 18.3, 1380],
  ["Dry ban mian|ban mian dry|干捞板面", 311, 621, 6.7, 4, 21.3, 755],
  [
    "Steamed chicken noodles|steamed chicken noodle",
    367,
    600,
    10.8,
    3.3,
    17.4,
    625,
  ],
  [
    "Fried Hokkien mee|hokkien fried prawn mee|福建炒虾面",
    328,
    569,
    5.5,
    1.5,
    25.1,
    861,
  ],
  [
    "Char siew wanton noodle|char siu wonton noodles|char siew wanton mee|叉烧云吞面",
    335,
    502,
    7.9,
    1.6,
    18.4,
    731,
  ],
  ["Dumpling you mian", 761, 496, 5.5, 2.6, 18.2, 1086],
  ["Ayam penyet", 425, 849, 8.9, 9, 21.7, 415],
  [
    "Nasi goreng kampung|nasi kampung goreng|kampung fried rice",
    405,
    798,
    7.1,
    7.1,
    24.6,
    746,
  ],
  ["Nasi lemak|椰浆饭", 395, 785, 9.2, 9, 17.7, 459],
  ["Ikan penyet", 274, 765, 7.8, 7, 22.2, 390],
  [
    "Nasi ambang|nasi ambeng|nasi ambang chicken",
    630,
    733,
    9.2,
    7.2,
    18.3,
    919,
  ],
  ["Tahu goreng set", 402, 690, 10.3, 9.9, 8.8, 573],
  ["Mee soto|mi soto", 281, 640, 9.2, 2.9, 20.3, 798],
  ["Mee bandung|mi bandung", 466, 622, 7.5, 5.2, 18.1, 625],
  ["Mee bakso|mie bakso|mi bakso", 435, 611, 5.7, 2.2, 25.9, 734],
  ["Lontong sayur|sayur lontong", 269, 593, 8.2, 6.6, 12.4, 312],
  ["Mee siam|mi siam|米暹", 566, 590, 4.9, 2.7, 24.3, 1156],
  ["Kentang ball with rice cube", 424, 490, 5.4, 3.9, 15.1, 491],
  ["Soto ayam", 693, 481, 6.2, 1.5, 19.1, 811],
  ["Mee rebus|mi rebus", 582, 472, 3.7, 2.4, 19, 1170],
  [
    "Boneless mutton biryani|boneless mutton briyani",
    459,
    728,
    8.7,
    8.9,
    14.7,
    868,
  ],
  ["Poori set|puri set", 474, 715, 6.6, 6.8, 21, 877],
  ["Masala thosai|masala dosa|masala dosai", 569, 714, 7, 6.9, 20.2, 999],
  [
    "Chapati set with potato|chapatti set with potato",
    336,
    695,
    6,
    6.1,
    21.8,
    862,
  ],
  [
    "Chapati set with potato masala|chapatti set with potato masala",
    603,
    652,
    4.5,
    3.2,
    27.2,
    1043,
  ],
  ["Idli set|idly set", 389, 639, 6.1, 6.5, 17.4, 408],
  ["Egg thosai|egg dosa|egg dosai", 325, 623, 7.5, 5.7, 17, 888],
  [
    "Vegetable biryani|vegetable briyani|veg biryani",
    640,
    595,
    4.2,
    5.6,
    18.8,
    1100,
  ],
];
const index = new Map<string, Sample>();
for (const row of samples) {
  for (const name of row[0].split("|")) index.set(name.toLowerCase(), row);
}
export const studyNames = [...index.keys()];
export function studyName(dish: string) {
  return index.get(dish.trim().toLowerCase())?.[0].split("|")[0];
}
export function studyFood(dish: string): Food | undefined {
  const row = index.get(dish.trim().toLowerCase());
  if (!row) return;
  const [names, basis, kj, protein, fat, carbs, sodium] = row;
  const name = names.split("|")[0]!;
  const factor = basis / 100;
  return {
    name: name + " · SG study",
    basis,
    amount: basis,
    values: {
      energy: kcalFromKj(kj) * factor,
      protein: protein * factor,
      fat: fat * factor,
      carbs: carbs * factor,
      sodium,
    },
  };
}

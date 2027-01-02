// Words that people romanise in several ways, written one way for matching.
const groups = [
  "pau bao baozi paau",
  "siew siu shao",
  "mee mi mie",
  "kway kuey kuay koay kwey",
  "teow tiao tiaw teaw",
  "kuih kueh kue",
  "biryani briyani beriani biriani beryani",
  "thosai tosai tosei dosa dosai",
  "wonton wanton wantan",
  "tauhu taufu tofu",
  "satay sate",
  "yam yum",
  "popiah popia",
  "prawn prawns shrimp shrimps",
  "chilli chili",
  "yogurt yoghurt",
  "doughnut donut",
  "economic economy",
  "aubergine eggplant brinjal",
  "noodles noodle",
  "onigiri omusubi",
  "karaage kaarage karage",
];
// More than one of a food finds what one does. Listed, because many names end
// in an "s" that belongs there, such as hummus or couscous.
const plurals = [
  "anchovy anchovies",
  "banana bananas",
  "blueberry blueberries",
  "breast breasts",
  "bun buns",
  "cake cakes",
  "carrot carrots",
  "curry curries",
  "drumstick drumsticks",
  "duck ducks",
  "cutlet cutlets",
  "dumpling dumplings",
  "egg eggs",
  "gravy gravies",
  "gyoza gyozas",
  "omelette omelettes",
  "onigiri onigiris",
  "patty patties",
  "pau paus",
  "potato potatoes",
  "radish radishes",
  "roll rolls",
  "salad salads",
  "satay satays",
  "strawberry strawberries",
  "thigh thighs",
  "toast toasts",
  "tomato tomatoes",
  "vegetable vegetables",
  "wing wings",
  "wonton wontons",
];
const written = new Map(
  [...groups, ...plurals].flatMap((group) => {
    const [first, ...others] = group.split(" ");
    return others.map((word) => [word, first!] as const);
  }),
);
/** One spelling for each word, so "char siu bao" equals "char siew pau". */
export function oneSpelling(text: string) {
  return text
    .toLowerCase()
    .split(/[\s,/-]+/)
    .filter(Boolean)
    .map((word) => written.get(word) ?? word)
    .join(" ");
}

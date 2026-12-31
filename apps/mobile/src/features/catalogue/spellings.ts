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
  "prawn shrimp",
  "prawns shrimps",
  "chilli chili",
  "yogurt yoghurt",
  "doughnut donut",
  "economic economy",
  "aubergine eggplant brinjal",
  "noodles noodle",
];
const written = new Map(
  groups.flatMap((group) => {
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

export type Sticker =
  | "chicken-rice"
  | "drink"
  | "eggs"
  | "fishball"
  | "kopi"
  | "laksa"
  | "mixed-rice"
  | "nasi-lemak"
  | "noodles"
  | "packet"
  | "plate"
  | "rice"
  | "roti"
  | "toast";

const noodle =
  /\b(?:mee|mie|mi|noodles?|bihun|bee ?hoon|vermicelli|(?:kway|kuey|kwey) teow|hor ?fun|mee ?pok|ramen|udon|(?:yaki)?soba|pasta|spaghetti|pad thai)\b/;

/** From the most exact name to the most general one. */
const drawings: [RegExp, Sticker][] = [
  [/\bnasi lemak\b/, "nasi-lemak"],
  [/\b(?<!claypot )chicken rice\b|\bnasi ayam\b/, "chicken-rice"],
  [/\blaksa\b|\bcurry (?:mee|noodles?)\b/, "laksa"],
  [
    /\b(?:mixed|economy) rice\b|\b(?:cai|chap) ?fan\b|\bnasi (?:campur|padang|kandar)\b/,
    "mixed-rice",
  ],
  [/\broti (?:canai|prata)\b|\b(?:prata|paratha|chapati)\b/, "roti"],
  [/\btoast\b/, "toast"],
  [
    /\bbubble tea\b|\b(?:iced|ais|peng)\b(?! kacang)|\b(?:juice|cola|smoothie|bandung|soft drink)\b/,
    "drink",
  ],
  [/\b(?:kopi|coffee|latte|cappuccino|teh|tea|milo)$/, "kopi"],
  [/\beggs?$/, "eggs"],
];

/**
 * The drawing for a meal without a photo. A dish without its own drawing gets
 * a general one, never that of another dish.
 */
export function stickerFor(name: string, packaged = false): Sticker {
  if (packaged) return "packet";
  if (/\bbread\b/i.test(name) && /\bkaya\b/i.test(name)) return "toast";
  // Only the first food of "Kaya toast, Kopi" names the picture.
  const text = name
    .toLowerCase()
    .split(/,| with | and | \+ | \(/)[0]!
    .trim();
  for (const [words, sticker] of drawings) if (words.test(text)) return sticker;
  if (noodle.test(text))
    return /\bfish ?ball/.test(text) ? "fishball" : "noodles";
  if (
    /\b(?:rice|nasi|briyani|biryani|omurice|\w*don|katsu curry)\b/.test(text) &&
    !/\b(?:rice (?:cakes?|crackers?|paper|cooker|milk|flour)|porridge)\b/.test(
      text,
    )
  )
    return "rice";
  return "plate";
}

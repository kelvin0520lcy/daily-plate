import type { Point, Position } from "./plateLayout";
export interface Pixels {
  width: number;
  height: number;
  data: Uint8Array;
}
type Match = (r: number, g: number, b: number) => boolean;
// These are conservative appearance checks on an existing prediction. They
// cannot identify a food. Never search the rest of the plate for a colour.
const anchovySide =
  /^(?:(?:fried|roasted|crispy) )?(?:peanuts (?:and|&) )?(?:anchovies|ikan bilis)(?: (?:and|&) peanuts)?$/i;
export function appearance(name: string): Match | undefined {
  if (
    /\b(?:lettuce|herbs?|cilantro|coriander|scallions?|spring onions?)\b/i.test(
      name,
    )
  )
    return (r, g, b) => g > r * 1.04 && g > b * 1.35 && g > 28;
  if (/^lime(?: wedges?| slices?)?$/i.test(name))
    return (r, g, b) =>
      g >= r && g > 148 && r >= 123 && r > g * 0.78 && g > b * 1.14;
  if (/^(?:chicken |turkey |sliced |deli )*ham(?: slices?)?$/i.test(name))
    return (r, g, b) => r > 150 && r > g * 1.14 && b > g * 0.8 && b > 78;
  if (/^(?:cheddar |processed |sliced )*cheese(?: slices?)?$/i.test(name))
    return (r, g, b) =>
      r > 170 && g > 125 && r > g && g > b * 1.31 && r < g * 1.5;
  if (/^(?:sambal|chill?i paste|chill?i sauce)$/i.test(name))
    return (r, g, b) => r < 193 && r > 40 && r > g * 1.7 && r > b * 1.7;
  if (
    /^(?:white |toasted |wholemeal |sandwich )*bread(?: slices?)?$/i.test(name)
  )
    return (r, g, b) =>
      r > 185 && g > 132 && b > 85 && r >= g && g >= b && r - b < 125;
  if (/^rice noodles?$/i.test(name))
    return (r, g, b) => r > 175 && g > 156 && b > 115 && r - b < 103;
  if (/\b(?:meat|roast pork|beef|char siu)\b/i.test(name))
    return (r, g, b) => r > 70 && r < 186 && r > g * 1.4 && g > b * 1.15;
  if (anchovySide.test(name))
    return (r, g, b) => r > 55 && r < 190 && r > g * 1.45 && g > b * 1.35;
  if (/^fried rice$/i.test(name))
    return (r, g, b) => r > 143 && g > 97 && r >= g && g > b;
  if (/^(?:fried |scrambled )?eggs?$/i.test(name))
    return (r, g, b) => r > 105 && g > 62 && r > g * 1.2 && g > b * 1.25;
  if (/^(?:(?:steamed|cooked|plain|jasmine|white) )*rice$/i.test(name))
    return (r, g, b) =>
      r > 148 &&
      g > 140 &&
      b > 104 &&
      Math.max(r, g, b) - Math.min(r, g, b) < 100;
  if (
    /\b(?:spinach|broccoli|leafy greens|green beans|bok choy|kangkong)\b/i.test(
      name,
    )
  )
    return (r, g, b) => g > r * 1.08 && g > b * 1.08 && g > 30;
  if (
    /^(?:(?:raw|red|fresh|small|grape|cherry|sliced) )*tomato(?:es)?(?: slices?)?$/i.test(
      name,
    )
  )
    return (r, g, b) => r > 105 && r > g * 1.65 && r > b * 1.55;
}
export function checkPoint(
  name: string,
  point: Point,
  image: Pixels | undefined,
): Point {
  if (!point) return null;
  const match = appearance(name.trim());
  if (!match) return point;
  const strict =
    anchovySide.test(name.trim()) ||
    /^(?:(?:steamed|plain|white|jasmine|cooked) )*rice$|tomato|spinach|broccoli|leafy greens/i.test(
      name,
    );
  if (!image || image.width !== image.height || image.width < 32)
    return strict ? null : point;
  // Only allow a short adjustment for red foods that can resemble tableware.
  const radius = /tomato/i.test(name) ? 6 : /^lime/i.test(name) ? 22 : 12;
  return (
    bestPatch(image, point, match, {
      radius,
      threshold: strict ? 21 : 15,
      step: 1,
      penalty: 0.8,
      keepSupported: true,
    }) ?? (strict ? null : point)
  );
}

type Search = {
  radius: number;
  threshold: number;
  step: number;
  penalty: number;
  keepSupported: boolean;
};
// Sample in crop percentages so moving between thumbnail resolutions cannot
// change the search area. A matching surround alone is insufficient.
export function bestPatch(
  { width: w, data }: Pixels,
  point: Position,
  match: Match,
  { radius, threshold, step, penalty, keepSupported }: Search,
): Point {
  function hit(x: number, y: number) {
    const u = Math.floor((x * w) / 100),
      v = Math.floor((y * w) / 100);
    if (u < 0 || v < 0 || u >= w || v >= w) return false;
    const i = (v * w + u) * 4;
    return match(data[i]!, data[i + 1]!, data[i + 2]!);
  }
  let best: Point = null,
    score = -Infinity;
  for (let dy = -radius; dy <= radius; dy++)
    for (let dx = -radius; dx <= radius; dx++) {
      const x = point.x + dx,
        y = point.y + dy;
      const distance = Math.hypot(dx, dy);
      if (distance > radius || !hit(x, y)) continue;
      let support = 0;
      for (let i = -2; i <= 2; i++)
        for (let j = -2; j <= 2; j++)
          if (hit(x + i * step, y + j * step)) support++;
      if (keepSupported && distance === 0 && support >= 16) return point;
      const rank = support - distance * penalty;
      if (support >= threshold && rank > score) {
        score = rank;
        best = { x, y };
      }
    }
  return best;
}

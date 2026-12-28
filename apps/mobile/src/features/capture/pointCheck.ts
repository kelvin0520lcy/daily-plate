import type { Point } from "./plateLayout";
export interface Pixels {
  width: number;
  height: number;
  data: Uint8Array;
}
type Match = (r: number, g: number, b: number) => boolean;
// These are conservative appearance checks on an existing prediction. They
// cannot identify a food. Never search the rest of the plate for a colour.
function appearance(name: string): Match | undefined {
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
    /^(?:(?:steamed|plain|white|jasmine|cooked) )*rice$|tomato|spinach|broccoli|leafy greens/i.test(
      name,
    );
  if (!image || image.width !== image.height || image.width < 32)
    return strict ? null : point;
  const { width, data } = image;
  const support = (x: number, y: number) => {
    let count = 0;
    for (let j = -2; j <= 2; j++)
      for (let i = -2; i <= 2; i++) {
        const u = Math.round(((x + i) * width) / 100),
          v = Math.round(((y + j) * width) / 100);
        if (u < 0 || v < 0 || u >= width || v >= width) continue;
        const k = (v * width + u) * 4;
        if (match(data[k]!, data[k + 1]!, data[k + 2]!)) count++;
      }
    return count;
  };
  if (support(point.x, point.y) >= 16) return point;
  // Only allow a short adjustment for red foods that can resemble tableware.
  const radius = /tomato/i.test(name) ? 6 : /^lime/i.test(name) ? 22 : 12;
  const threshold = strict ? 21 : 15;
  let best: Point = null,
    score = -Infinity;
  for (let j = -radius; j <= radius; j++)
    for (let i = -radius; i <= radius; i++) {
      const dist = Math.hypot(i, j);
      if (dist > radius) continue;
      const x = point.x + i,
        y = point.y + j;
      const n = support(x, y);
      if (n >= threshold && n - dist * 0.8 > score) {
        score = n - dist * 0.8;
        best = { x, y };
      }
    }
  return best ?? (strict ? null : point);
}

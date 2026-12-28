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
    /^(?:(?:red|fresh|small|grape|cherry|sliced) )*tomato(?:es)?$/i.test(name)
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
  if (!image || image.width !== image.height || image.width < 32) return null;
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
  // Tiny red objects have many lookalikes including tableware. Never relocate.
  if (/tomato/i.test(name)) return null;
  let best: Point = null,
    score = -Infinity;
  for (let j = -12; j <= 12; j++)
    for (let i = -12; i <= 12; i++) {
      const dist = Math.hypot(i, j);
      if (dist > 12) continue;
      const x = point.x + i,
        y = point.y + j;
      const n = support(x, y);
      if (n >= 21 && n - dist > score) {
        score = n - dist;
        best = { x, y };
      }
    }
  return best;
}

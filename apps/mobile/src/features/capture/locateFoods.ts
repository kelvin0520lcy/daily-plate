import { checkPoint, type Pixels } from "./pointCheck";
import { visiblePoints, type Point, type Position } from "./plateLayout";
type Observation = { name: string; point: Point };
type Match = (r: number, g: number, b: number) => boolean;
const layers = {
  bread: (r, g, b) =>
    r > 177 &&
    r >= g &&
    g >= b &&
    g > 132 &&
    b > 105 &&
    r - b < 105 &&
    r - b > 14,
  greens: (r, g, b) => g > 70 && g > r * 1.02 && g > b * 1.55,
  cheese: (r, g, b) =>
    r > 163 && g > 117 && r > g && r < g * 1.52 && g > b * 1.37 && r - b > 84,
  ham: (r, g, b) =>
    r > 135 && r > g * 1.13 && b > g * 0.81 && b > 72 && r - b < 122,
  tomato: (r, g, b) => r > 106 && r > g * 1.82 && r > b * 2.2 && g < 111,
} satisfies Record<string, Match>;
type Layer = keyof typeof layers;
function layer(name: string): Layer | undefined {
  if (
    /\b(?:sauce|soup|jam|spread|juice|powder|crumbs?|paste|ketchup)\b/i.test(
      name,
    )
  )
    return;
  if (/\bsandwich(?:es)?\b/i.test(name) && !/\bsandwich bread\b/i.test(name))
    return;
  if (/\b(?:bread|toast|bun)\b/i.test(name)) return "bread";
  if (/\b(?:lettuce|greens)\b/i.test(name)) return "greens";
  if (/\bcheese\b/i.test(name)) return "cheese";
  if (/\bham\b/i.test(name)) return "ham";
  if (/\btomato(?:es)?\b/i.test(name)) return "tomato";
}
// Sandwich fillings are thin. Require the centre itself and a surrounding
// patch to match. Bread needs a wider patch than a slice of cheese.
function anchor(kind: Layer, point: Position, image: Pixels) {
  const { width: w, data } = image;
  const match = layers[kind];
  function hit(x: number, y: number) {
    const u = Math.floor((x * w) / 100),
      v = Math.floor((y * w) / 100);
    if (u < 0 || v < 0 || u >= w || v >= w) return false;
    const i = (v * w + u) * 4;
    return match(data[i]!, data[i + 1]!, data[i + 2]!);
  }
  // The broad toast surface may be well away from a point in the filling.
  // Use finer sampling to avoid skipping thin folds of sliced meat.
  const radius = kind === "bread" ? 32 : 18;
  const step = kind === "bread" ? 2.6 : kind === "ham" ? 0.65 : 1;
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
      const rank = support - distance * 0.38;
      if (support >= 15 && rank > score) {
        score = rank;
        best = { x, y };
      }
    }
  return best;
}
export function locateFoods(items: Observation[], image: Pixels | undefined) {
  const kinds = items.map((i) => layer(i.name));
  const layered =
    kinds.includes("bread") && new Set(kinds.filter(Boolean)).size >= 3;
  return visiblePoints(items).map((point, i) => {
    if (!point) return null;
    const { name } = items[i]!;
    const kind = kinds[i];
    if (layered && kind)
      return image &&
        image.width === image.height &&
        image.width >= 32 &&
        image.data.length === image.width * image.height * 4
        ? anchor(kind, point, image)
        : null;
    return checkPoint(name, point, image);
  });
}

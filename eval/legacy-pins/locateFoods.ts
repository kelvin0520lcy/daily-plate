import { regionPoint } from "./regions";
import { bestPatch, appearance, checkPoint, type Pixels } from "./pointCheck";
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
    r > 163 && g > 117 && r > g && r < g * 1.4 && g > b * 1.37 && r - b > 84,
  ham: (r, g, b) =>
    r > 135 && r > g * 1.13 && b > g * 0.81 && b > 72 && r - b < 122,
  tomato: (r, g, b) =>
    r > 106 && g > r * 0.16 && r > g * 2.1 && r > b * 2.2 && g < 111,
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
  // The broad toast surface may be well away from a point in the filling.
  // Use finer sampling to avoid skipping thin folds of sliced meat.
  const radius = kind === "bread" ? 32 : 18;
  const step =
    kind === "bread"
      ? 2.6
      : kind === "ham"
        ? 0.65
        : kind === "cheese" || kind === "tomato"
          ? 0.8
          : 1;
  return bestPatch(image, point, layers[kind], {
    radius,
    threshold: 15,
    step,
    penalty: 0.38,
    keepSupported: false,
  });
}
export function locateFoods(items: Observation[], image: Pixels | undefined) {
  const kinds = items.map((i) => layer(i.name));
  const layered =
    kinds.includes("bread") && new Set(kinds.filter(Boolean)).size >= 3;
  return visiblePoints(items).map((point, i) => {
    if (!point) return null;
    const { name } = items[i]!;
    const kind = kinds[i];
    const sandwich = layered && kind;
    const estimate = sandwich
      ? image
        ? anchor(kind, point, image)
        : null
      : checkPoint(name, point, image);
    const match = sandwich ? layers[kind] : appearance(name.trim());
    if (!image || !match) return estimate;
    // Do not expand the range of a local correction or attach unrelated
    // tableware to a label. A missing model location stays unplaced.
    return estimate
      ? regionPoint(image, match, estimate, 3, /^lime\b/i.test(name.trim()))
      : null;
  });
}

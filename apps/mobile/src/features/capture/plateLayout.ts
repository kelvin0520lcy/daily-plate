export type Position = { x: number; y: number };
export type Point = Position | null | undefined;
export function visiblePoints(rows: { point: Point; uncertain?: boolean }[]) {
  const candidates = rows.map(({ point: p, uncertain }) =>
    p &&
    !uncertain &&
    p.x >= 0 &&
    p.y >= 0 &&
    p.x <= 100 &&
    p.y <= 100 &&
    (p.x > 1 || p.y > 1)
      ? p
      : null,
  );
  return candidates.map((p, i) =>
    p &&
    candidates.some(
      (q, j) => q && i !== j && Math.hypot(q.x - p.x, q.y - p.y) < 5,
    )
      ? null
      : p,
  );
}
type Label = Position & {
  index: number;
  left: number;
  top: number;
  ax: number;
  ay: number;
};
const clamp = (n: number, min: number, max: number) =>
  Math.min(max, Math.max(min, n));
function cross(a: Label, b: Label) {
  const side = (l: Label, x: number, y: number) =>
    (l.ax - l.x) * (y - l.y) - (l.ay - l.y) * (x - l.x);
  return (
    side(a, b.x, b.y) * side(a, b.ax, b.ay) < 0 &&
    side(b, a.x, a.y) * side(b, a.ax, a.ay) < 0
  );
}
// Move the text, never the food point. Try short leaders first, rejecting
// collisions. Unplaced items remain selectable below the image.
export function placeLabels(
  points: Point[],
  side: number,
  w: number,
  h: number,
) {
  const labels: Label[] = [];
  if (side < w + 8 || side < h + 8) return labels;
  const pins = points.flatMap((p, index) =>
    p ? [{ index, x: (p.x * side) / 100, y: (p.y * side) / 100 }] : [],
  );
  const inside = (x: number, y: number, l: Label, margin: number) =>
    x > l.left - margin &&
    x < l.left + w + margin &&
    y > l.top - margin &&
    y < l.top + h + margin;
  const cuts = (a: Label, b: Label) => {
    for (let t = 0; t <= 1; t += 0.05)
      if (inside(a.x + t * (a.ax - a.x), a.y + t * (a.ay - a.y), b, 3))
        return true;
    return false;
  };
  for (const p of pins) {
    let best: Label | undefined,
      score = Infinity;
    for (const distance of [25, 40, 65, 95, 130])
      for (const [dx, dy] of [
        [0, -1],
        [0, 1],
        [-1, 0],
        [1, 0],
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ] as const) {
        const left = clamp(
          p.x + dx * (w / 2 + distance) - w / 2,
          4,
          side - w - 4,
        );
        const top = clamp(
          p.y + dy * (h / 2 + distance) - h / 2,
          4,
          side - h - 4,
        );
        const l = {
          ...p,
          left,
          top,
          ax: clamp(p.x, left + 6, left + w - 6),
          ay: clamp(p.y, top + 5, top + h - 5),
        };
        const cost =
          Math.hypot(l.ax - p.x, l.ay - p.y) +
          0.18 * Math.min(left, side - left - w, top, side - top - h);
        if (cost >= score || pins.some((q) => inside(q.x, q.y, l, 16)))
          continue;
        if (
          labels.some(
            (b) =>
              (Math.abs(left - b.left) < w + 4 &&
                Math.abs(top - b.top) < h + 4) ||
              cross(l, b) ||
              cuts(l, b) ||
              cuts(b, l),
          )
        )
          continue;
        best = l;
        score = cost;
      }
    if (best) labels.push(best);
  }
  return labels;
}

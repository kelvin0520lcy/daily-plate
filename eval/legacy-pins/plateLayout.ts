export type Position = { x: number; y: number };
export type Point = Position | null | undefined;
export function visiblePoints(rows: { point: Point; uncertain?: boolean }[]) {
  // Nearby ingredients can share a boundary. Keep each valid observation.
  return rows.map(({ point: p }) =>
    p &&
    p.x >= 0 &&
    p.y >= 0 &&
    p.x <= 100 &&
    p.y <= 100 &&
    (p.x > 1 || p.y > 1)
      ? p
      : null,
  );
}
export function plateLayout(points: Point[], side: number, scale: number) {
  const factor = Math.max(1, Math.min(1.4, scale));
  const w = Math.max(
    1,
    Math.min(Math.round(108 * factor), Math.floor((side - 16) / 2)),
  );
  const h = Math.ceil(59 * factor);
  const labels = placeLabels(points, side, w, h);
  return {
    w,
    h,
    labels,
    height: Math.max(side, ...labels.map((l) => l.top + h + 5)),
  };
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
// Try every edge first. If the plate is packed, extend the canvas instead
// of dropping an ingredient. Location-free labels never get a leader.
export function placeLabels(
  points: Point[],
  side: number,
  w: number,
  h: number,
) {
  const pins = points.flatMap((p, index) =>
    p ? [{ index, x: (p.x * side) / 100, y: (p.y * side) / 100 }] : [],
  );
  const inside = (x: number, y: number, l: Label, m: number) =>
    x > l.left - m && x < l.left + w + m && y > l.top - m && y < l.top + h + m;
  const cuts = (a: Label, b: Label) => {
    if (!points[a.index]) return false;
    for (let i = 0; i <= 12; i++)
      if (
        inside(
          a.x + ((a.ax - a.x) * i) / 12,
          a.y + ((a.ay - a.y) * i) / 12,
          b,
          2,
        )
      )
        return true;
    return false;
  };
  const slots: Position[] = [];
  const cols = Math.max(2, Math.floor((side - 6) / (w + 5)));
  const levels = Math.max(2, Math.floor((side - 6) / (h + 5)));
  for (let row = 0; row < levels; row++)
    for (let col = 0; col < cols; col++) {
      slots.push({
        x: 5 + (col * (side - w - 10)) / (cols - 1),
        y: 5 + (row * (side - h - 10)) / (levels - 1),
      });
    }

  const order = points
    .map((_, i) => i)
    .sort((a, b) => Number(!!points[b]) - Number(!!points[a]));
  // Compare several placement orders so one early choice cannot force a long
  // line across the entire photo. Keep runtime bounded by the eight-item contract.
  let winner: Label[] = [],
    lowest = Infinity;
  for (let start = 0; start < Math.max(1, pins.length); start++) {
    const labels: Label[] = [];
    let total = 0;
    for (const index of [
      ...order.slice(start, pins.length),
      ...order.slice(0, start),
      ...order.slice(pins.length),
    ]) {
      const point = points[index];
      const x = point ? (point.x * side) / 100 : side / 2,
        y = point ? (point.y * side) / 100 : side / 2;
      let best: Label | undefined,
        score = Infinity;
      function consider(left: number, top: number) {
        const l = {
          index,
          x,
          y,
          left,
          top,
          ax: clamp(x, left + 7, left + w - 7),
          ay: clamp(y, top + 6, top + h - 6),
        };
        if (
          labels.some(
            (b) =>
              Math.abs(left - b.left) < w + 4 && Math.abs(top - b.top) < h + 4,
          ) ||
          pins.some((q) => inside(q.x, q.y, l, 11))
        )
          return;
        let cost = point
          ? Math.hypot(l.ax - x, l.ay - y) +
            0.75 * Math.min(left, side - left - w, top, side - top - h)
          : Math.min(top, side - top - h) * 2 + Math.min(left, side - left - w);
        if (cost >= score) return;
        for (const b of labels) {
          if (point && points[b.index] && cross(l, b)) cost += side;
          if (cuts(l, b) || cuts(b, l)) cost += side * 2;
        }
        if (cost < score) {
          best = l;
          score = cost;
        }
      }
      for (const slot of slots) consider(slot.x, slot.y);
      if (point) {
        for (const d of [23, 44, 70, 100])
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
            consider(
              clamp(x + dx * (w / 2 + d) - w / 2, 5, side - w - 5),
              clamp(y + dy * (h / 2 + d) - h / 2, 5, side - h - 5),
            );
          }
      }
      if (!best) {
        const overflow = labels.filter((l) => l.top >= side).length;
        consider(
          5 + (overflow % cols) * (w + 5),
          side + 12 + Math.floor(overflow / cols) * (h + 5),
        );
      }
      if (best) {
        labels.push(best);
        total += score + (best.top >= side ? side * 4 : 0);
      }
    }
    if (total < lowest) {
      winner = labels;
      lowest = total;
    }
  }
  return winner;
}

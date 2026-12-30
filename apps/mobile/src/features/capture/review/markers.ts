export type Point = { x: number; y: number };

const clamp = (n: number, low: number, high: number) =>
  Math.min(high, Math.max(low, n));

/** Percent of the photo to pixels, with the whole dot inside the photo. */
export function place(point: Point, side: number, radius: number): Point {
  const edge = (percent: number) =>
    clamp((percent * side) / 100, radius, side - radius);
  return { x: edge(point.x), y: edge(point.y) };
}

/** Pixels back to percent, for a dot that was dragged. */
export function locate(point: Point, side: number): Point {
  const percent = (n: number) =>
    Math.round(clamp((n * 100) / side, 0, 100) * 10) / 10;
  return { x: percent(point.x), y: percent(point.y) };
}

/** Moves touching dots apart just enough to read and tap each number. */
export function spread(
  dots: Point[],
  gap: number,
  side: number,
  radius: number,
): Point[] {
  const placed = dots.map((dot) => ({ ...dot }));
  for (let round = 0; round < 60; round++) {
    let moved = false;
    placed.forEach((a, i) => {
      for (const b of placed.slice(i + 1)) {
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const distance = Math.hypot(dx, dy);
        if (distance >= gap - 0.01) continue;
        moved = true;
        const push = (gap - distance) / 2;
        // Dots on the same spot fan out in different directions.
        const ux = distance ? dx / distance : Math.cos(i * 2.4);
        const uy = distance ? dy / distance : Math.sin(i * 2.4);
        a.x = clamp(a.x - ux * push, radius, side - radius);
        a.y = clamp(a.y - uy * push, radius, side - radius);
        b.x = clamp(b.x + ux * push, radius, side - radius);
        b.y = clamp(b.y + uy * push, radius, side - radius);
      }
    });
    if (!moved) break;
  }
  return placed;
}

/** The index of the dot closest to a tap, so that neighbours never swap. */
export function nearest(dots: Point[], tap: Point) {
  let best = 0;
  dots.forEach((dot, i) => {
    const current = dots[best]!;
    if (
      Math.hypot(dot.x - tap.x, dot.y - tap.y) <
      Math.hypot(current.x - tap.x, current.y - tap.y)
    )
      best = i;
  });
  return best;
}

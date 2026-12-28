export type Point = { x: number; y: number } | null | undefined;

// The photo remains square. Split by height, then order each rail from left to
// right so the shortest leaders generally stay on their own side of the plate.
export function plateLayout(points: Point[], active: number, columns: number) {
  const pages = Math.ceil(points.length / (2 * columns));
  const size = Math.ceil(points.length / pages);
  const start = Math.floor(active / size) * size;
  const items = points
    .slice(start, start + size)
    .map((point, i) => ({ point, index: i + start }));
  const byX = (a: (typeof items)[number], b: (typeof items)[number]) =>
    (a.point?.x ?? 50) - (b.point?.x ?? 50);
  items.sort((a, b) => (a.point?.y ?? 50) - (b.point?.y ?? 50));
  const split = Math.ceil(items.length / 2);
  return [
    items.slice(0, split).sort(byX),
    items.slice(split).sort(byX),
  ] as const;
}

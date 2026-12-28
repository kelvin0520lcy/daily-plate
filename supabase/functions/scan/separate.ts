// The model describes one continuous exposed strip per food. Only choose
// points on that strip. Give the least movable pieces first choice.
type Pin = { x: number; y: number };
export function separate(strips: (number[] | null)[]): (Pin | null)[] {
  const result: (Pin | null)[] = strips.map(() => null);
  const order = strips
    .flatMap((span, index) => {
      if (
        !span ||
        span.length !== 4 ||
        span.some((n) => !Number.isFinite(n) || n < 0 || n > 100)
      )
        return [];
      const [x, y, endX, endY] = span as [number, number, number, number];
      if ((x <= 1 && y <= 1) || (endX <= 1 && endY <= 1)) return [];
      const dx = endX - x,
        dy = endY - y;
      return [{ index, x, y, dx, dy, length: Math.hypot(dx, dy) }];
    })
    .sort((a, b) => a.length - b.length);
  for (const { index, x, y, dx, dy } of order) {
    for (const t of [0.5, 0.25, 0.75, 0, 1]) {
      const candidate = { x: x + t * dx, y: y + t * dy };
      if (
        result.some(
          (p) => p && Math.hypot(p.x - candidate.x, p.y - candidate.y) < 5,
        )
      )
        continue;
      result[index] = candidate;
      break;
    }
  }
  return result;
}

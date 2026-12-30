/**
 * Where each meal starts on the ring and how much of it the meal takes, in
 * turns. A day over its goal fills the ring exactly, split by meal.
 */
export function shares(kcal: number[], target: number) {
  const eaten = kcal.reduce((sum, n) => sum + n, 0);
  const whole = Math.max(target, eaten);
  let from = 0;
  return kcal.map((n) => {
    const part = whole > 0 ? n / whole : 0;
    const share = { from, part };
    from += part;
    return share;
  });
}

/**
 * Moves the photos on the ring apart so none covers its neighbour. Order is
 * kept, and the last one stays before the top where the ring begins.
 */
export function spaced(ends: number[], gap: number) {
  const placed = [...ends];
  let low = 0;
  for (let i = 0; i < placed.length; i++) {
    placed[i] = Math.max(placed[i]!, low + (i || placed.length > 1 ? gap : 0));
    low = placed[i]!;
  }
  let high = 1;
  for (let i = placed.length - 1; i >= 0; i--) {
    placed[i] = Math.min(placed[i]!, high);
    high = placed[i]! - gap;
  }
  return placed;
}

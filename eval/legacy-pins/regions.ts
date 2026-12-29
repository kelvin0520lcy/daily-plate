import type { Pixels } from "./pointCheck";
import type { Position } from "./plateLayout";

// Build a full-crop binary mask before consulting the location hint. Use
// four-neighbour components so diagonally touching foods stay separate.
export function regionPoint(
  image: Pixels,
  matches: (r: number, g: number, b: number) => boolean,
  hint: Position,
  radius: number,
  compact = false,
) {
  const { width: w, height: h, data } = image;
  if (w < 32 || w > 224 || h !== w || data.length !== w * h * 4) return null;
  const n = w * h;
  const mask = new Uint8Array(n);
  for (let i = 0; i < n; i++)
    if (matches(data[4 * i]!, data[4 * i + 1]!, data[4 * i + 2]!)) mask[i] = 1;
  const queue = new Int32Array(n);
  let best: Position | null = null,
    score = -Infinity;
  const step = 100 / w;
  for (let i = 0; i < n; i++) {
    if (mask[i] !== 1) continue;
    let size = 0;
    const add = (j: number) => {
      if (mask[j] === 1) {
        mask[j] = 2;
        queue[size++] = j;
      }
    };
    add(i);
    let touchesEdge = false;
    for (let k = 0; k < size; k++) {
      const j = queue[k]!;
      if (j < w || j >= n - w || j % w === 0 || j % w === w - 1)
        touchesEdge = true;
      if (j % w) add(j - 1);
      if (j % w < w - 1) add(j + 1);
      add(j + w);
      add(j - w);
    }
    // A compact garnish should not expand into a backdrop or a table edge.
    if (compact && (touchesEdge || size > n * 0.08)) continue;
    if (size < Math.max(12, n * 0.0015) || size > n * 0.8) continue;
    // Prefer pixels inside the component. Its geometric centroid may be in a hole.
    for (let k = 0; k < size; k++) {
      const j = queue[k]!,
        col = j % w,
        row = Math.floor(j / w);
      if (!col || col === w - 1 || !row || row === w - 1) continue;
      const x = (col + 0.5) * step,
        y = (row + 0.5) * step;
      const distance = Math.hypot(x - hint.x, y - hint.y);
      if (distance > radius) continue;
      let depth = 0;
      for (let d = 1; d <= 5 && col >= d && col + d < w; d++) {
        if (
          !mask[j - d] ||
          !mask[j + d] ||
          !mask[j - w * d] ||
          !mask[j + w * d]
        )
          break;
        depth = d;
      }
      if (!depth) continue;
      const rank = depth * step - distance + Math.min(size / n, 0.02) * 50;
      if (rank > score) {
        best = { x, y };
        score = rank;
      }
    }
  }
  return best;
}

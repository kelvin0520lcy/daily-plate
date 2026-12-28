type Raster = { width: number; height: number; data: Uint8Array };
// Look for one square bounded by the app's paper-coloured margins. Work on
// a reduced full-height preview so centring cannot cut off an offset photo.
export function mealFrame(im: Raster, width: number, height: number) {
  const { data, width: w, height: h } = im;
  if (
    w < 96 ||
    h / w < 1.65 ||
    h / w > 3 ||
    Math.abs(height / width - h / w) > 0.02 ||
    data.length !== 4 * w * h
  )
    return;
  function paper(x: number, y: number) {
    const i = (y * w + x) * 4;
    return (
      data[i]! > 239 &&
      Math.abs(data[i + 1]! - 248) <= 14 &&
      Math.abs(data[i + 2]! - 233) <= 14
    );
  }
  const spans: { y: number; left: number; right: number }[][] = [];
  for (let y = 0; y < h; y++) {
    let left = 0,
      right = w - 1;
    while (left < w && paper(left, y)) left++;
    while (right >= 0 && paper(right, y)) right--;
    if (
      left < w * 0.025 ||
      left > w * 0.13 ||
      Math.abs(w - 1 - right - left) > w * 0.04
    )
      continue;
    let count = 0;
    for (let x = left; x <= right; x++) if (!paper(x, y)) count++;
    if (count < w * 0.52) continue;
    const last = spans.at(-1);
    if (!last || y - last.at(-1)!.y > 3) spans.push([]);
    spans.at(-1)!.push({ y, left, right });
  }
  const candidates = spans.filter((rows) => rows.length > w * 0.7);
  if (candidates.length !== 1) return;
  const rows = candidates[0]!;
  const median = (values: number[]) =>
    values.sort((a, b) => a - b)[Math.floor(values.length / 2)]!;
  const left = median(rows.map((r) => r.left)),
    right = median(rows.map((r) => r.right));
  const top = rows[0]!.y,
    bottom = rows.at(-1)!.y;
  const span = right - left + 1;
  if (
    Math.abs(bottom - top + 1 - span) > w * 0.035 ||
    top < 4 ||
    bottom >= h - 4
  )
    return;
  const side = Math.floor(
    Math.min((span * width) / w, ((bottom - top + 1) * height) / h) -
      (2 * width) / w,
  );
  if (side < 64) return;
  return {
    originX: Math.round((((left + right + 1) * width) / w - side) / 2),
    originY: Math.round((((top + bottom + 1) * height) / h - side) / 2),
    width: side,
    height: side,
  };
}

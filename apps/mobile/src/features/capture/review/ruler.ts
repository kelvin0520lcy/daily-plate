export const marks = [
  ["Half", 0.5],
  ["¾", 0.75],
  ["All", 1],
] as const;
/** Width of the whole serving on the ruler. */
export const reach = 320;

/** A share of the serving, to a hundredth of a gram. */
export const part = (share: number, whole: number) =>
  Math.round(share * whole * 100) / 100;

/** Even steps that suit the size of the serving. */
export function rulerSteps(whole: number) {
  const tick = whole >= 160 ? 10 : whole >= 80 ? 5 : whole >= 40 ? 2 : 1;
  return { tick, fine: whole >= 160 ? 5 : whole >= 40 ? 2 : 1 };
}

/** The grams under the pointer. Close to a mark, the mark wins. */
export function rulerGrams(x: number, whole: number, most: number) {
  const scale = reach / whole;
  const grams = x / scale;
  for (const [, share] of marks)
    if (Math.abs(share * whole - grams) * scale < 8) return part(share, whole);
  const { fine } = rulerSteps(whole);
  return Math.min(most, Math.max(fine, Math.round(grams / fine) * fine));
}

export type Share = 0 | 0.5 | 1;

// Match a separate liquid component only. "Noodles in broth" is a whole dish.
export const isBroth = (name: string) =>
  /^(?:(?:clear|chicken|vegetable|beef|pork|fish|soup|noodle|seafood|spicy|soup base|laksa) )*broth$/i.test(
    name.trim(),
  );

export function brothAmount(grams: number, share: Share) {
  return Math.round(grams * 100 * share) / 100;
}

// Older builds reject a portion note longer than this.
const limit = 140;

/** Fit the model's portion note to the phone without cutting a sentence. */
export function portionNote(text: string) {
  const clean = text
    .replace(/[\u00AD\u200B-\u200D\u2060\uFEFF]/g, "")
    .replace(/\s*[·•]\s*/g, ", ")
    .replace(/\s+/g, " ")
    .trim();
  if (clean.length <= limit)
    return /[.!?]$/.test(clean) ? clean : clean.replace(/[,;:]?$/, ".");
  const head = clean.slice(0, limit);
  // A capital must follow, so "approx. 120 g" is not taken for a sentence end.
  const ends = [...clean.matchAll(/[.!?](?= \p{Lu}|$)/gu)].filter(
    (end) => end.index < limit,
  );
  if (ends.length) return clean.slice(0, ends.at(-1)!.index + 1);
  const clause = Math.max(head.lastIndexOf(", "), head.lastIndexOf("; "));
  const cut = clause > limit / 2 ? clause : head.lastIndexOf(" ");
  return head.slice(0, cut > 0 ? cut : limit - 1).replace(/[,;:]$/, "") + ".";
}

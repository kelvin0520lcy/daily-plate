// Edits needed to turn one word into another, counting a swap of two
// neighbouring letters as one.
function distance(a: string, b: string) {
  const rows = [Array.from({ length: b.length + 1 }, (_, i) => i)];
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1];
      row[j] = Math.min(
        rows[i - 1]![j]! + 1,
        row[j - 1]! + 1,
        rows[i - 1]![j - 1]! + (same ? 0 : 1),
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        row[j] = Math.min(row[j]!, rows[i - 2]![j - 2]! + 1);
    }
    rows.push(row);
  }
  return rows[a.length]![b.length]!;
}

/**
 * Replaces misspelt words with the closest known one. Words under five letters
 * and words that already start a known one are left alone, so typing the first
 * half of a name never jumps to something else.
 */
export function respell(query: string, vocabulary: readonly string[]) {
  const words = query.trim().toLowerCase().split(/\s+/);
  return words
    .map((word) => {
      if (word.length < 5 || vocabulary.some((v) => v.startsWith(word)))
        return word;
      const allowed = word.length < 8 ? 1 : 2;
      let best = word,
        fewest = allowed + 1;
      for (const known of vocabulary) {
        if (Math.abs(known.length - word.length) > allowed) continue;
        const edits = distance(word, known);
        if (edits < fewest) {
          best = known;
          fewest = edits;
        }
      }
      return best;
    })
    .join(" ");
}

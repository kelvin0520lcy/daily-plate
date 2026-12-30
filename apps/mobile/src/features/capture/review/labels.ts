import type { Point } from "./markers";

/** Widths in Red Hat Text SemiBold at size 1, rounded up for safety. */
const wide = /[mwMW@]/;
const thin = /[ijlt'’.,:;|!fIr ()]/;
export function textWidth(text: string, size: number) {
  let sum = 0;
  for (const letter of text)
    sum += wide.test(letter)
      ? 0.9
      : thin.test(letter)
        ? 0.38
        : /[A-Z]/.test(letter)
          ? 0.72
          : 0.6;
  return Math.ceil(sum * size);
}

/**
 * A name that fits on the photo. The food itself comes last in most names, so
 * "Crispy fried shallots" becomes "Fried shallots" rather than "Crispy fried".
 */
export function brief(name: string, most: number) {
  const plain =
    name
      .replace(/\s*\(.*?\)/g, "")
      .replace(/(\S) (slices?|pieces?|cubes|strips|wedges|chunks)$/i, "$1")
      .split(/,| with | and | in | without /i)[0]!
      .trim() || name;
  const words = plain.split(/\s+/);
  while (words.length > 1 && words.join(" ").length > most) words.shift();
  const text = words.join(" ");
  const cut =
    text.length > most ? text.slice(0, most - 1).trimEnd() + "…" : text;
  return cut.slice(0, 1).toUpperCase() + cut.slice(1);
}

/** Room kept free along the border of the photo. */
const edge = 5;

export type Box = { x: number; y: number; w: number; h: number };
export type Tag = { text: string; box: Box; side: "left" | "right" | "over" };

const meet = (a: Box, b: Box, room = 0) =>
  a.x < b.x + b.w + room &&
  b.x < a.x + a.w + room &&
  a.y < b.y + b.h + room &&
  b.y < a.y + a.h + room;

/**
 * Finds a free place beside each dot for its name. A name never covers another
 * dot or name. One that has no room gets a shorter form, and then none: its
 * number still matches the strip of foods right under the photo.
 */
export function arrange(
  dots: Point[],
  names: string[],
  {
    side,
    dot,
    size,
    first,
    blocked = [],
  }: {
    side: number;
    dot: number;
    /** Font size of the names. */
    size: number;
    /** The chosen food is placed before the others. */
    first?: number;
    /** Buttons that already lie on the photo. */
    blocked?: Box[];
  },
): (Tag | undefined)[] {
  const height = Math.max(dot, Math.ceil(size * 1.75));
  const spots: Box[] = dots.map((d) => ({
    x: d.x - dot / 2,
    y: d.y - dot / 2,
    w: dot,
    h: dot,
  }));
  let tags: (Tag | undefined)[] = dots.map(() => undefined);
  function options(i: number, text: string): Tag[] {
    const at = dots[i]!;
    const w = dot + textWidth(text, size) + 13;
    const y = at.y - height / 2;
    const alone = w - dot + 6;
    const level = Math.min(
      side - alone - edge,
      Math.max(edge, at.x - alone / 2),
    );
    const right: Tag = {
      text,
      side: "right",
      box: { x: at.x - dot / 2, y, w, h: height },
    };
    const left: Tag = {
      text,
      side: "left",
      box: { x: at.x + dot / 2 - w, y, w, h: height },
    };
    // Centred on the dot, or moved to one side of it.
    const over = (top: number): Tag[] =>
      [level, at.x - dot / 2, at.x + dot / 2 - alone].map((x) => ({
        text,
        side: "over",
        box: { x, y: top, w: alone, h: height - 4 },
      }));
    return [
      ...(at.x > side / 2 ? [left, right] : [right, left]),
      ...over(at.y + dot / 2 + 2),
      ...over(at.y - dot / 2 - height + 2),
    ];
  }
  function fits(i: number, { box }: Tag) {
    return (
      box.x >= edge &&
      box.y >= edge &&
      box.x + box.w <= side - edge &&
      box.y + box.h <= side - edge &&
      !blocked.some((b) => meet(box, b, 2)) &&
      !spots.some((spot, j) => j !== i && meet(box, spot, 1)) &&
      !tags.some((tag, j) => j !== i && tag && meet(box, tag.box, 2))
    );
  }
  const order = dots.map((_, i) => i);
  // The food with the fewest free places goes first.
  const freedom = order.map(
    (i) => options(i, brief(names[i]!, 16)).filter((t) => fits(i, t)).length,
  );
  order.sort(
    (a, b) =>
      Number(b === first) - Number(a === first) || freedom[a]! - freedom[b]!,
  );
  let best = tags;
  const count = (list: (Tag | undefined)[]) => list.filter(Boolean).length;
  // Long names first. If they leave a food without its name, all go short.
  for (const lengths of [[16, 9], [9]]) {
    const line = [...order];
    for (let attempt = 0; attempt < 12; attempt++) {
      tags = dots.map(() => undefined);
      for (const most of lengths)
        for (const i of line)
          tags[i] ??= options(i, brief(names[i]!, most)).find((t) =>
            fits(i, t),
          );
      if (count(tags) > count(best)) best = tags;
      const left = line.findIndex((i) => !tags[i]);
      if (left < 0) return best;
      // The food left out goes early in the next attempt.
      line.splice(first === undefined ? 0 : 1, 0, ...line.splice(left, 1));
    }
  }
  return best;
}

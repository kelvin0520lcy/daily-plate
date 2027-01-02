import { oneSpelling } from "./spellings";

/** How well a name fits what was typed. Lower is closer. */
export const fits = {
  exact: 0,
  /** Every word is there, and the name starts with them. */
  starts: 1,
  words: 2,
  /** Only another name for the food has the words. */
  also: 3,
  /** A word starts with it, as "app" does in "apple". */
  partly: 4,
  /** Inside another word, as "apple" is in "pineapple". */
  inside: 5,
  none: 6,
};
const split = (text: string) =>
  text
    .toLowerCase()
    .split(/[\s,/()-]+/)
    .filter(Boolean);
// Chinese is written without spaces, so there a part counts as a word.
const han = /\p{Script=Han}/u;

/** A food's names, taken apart once. Every key press compares all of them. */
export type Names = {
  shown: string;
  own: string[];
  all: string[];
  text: string;
};
/** `name` is what people read, `also` its other names. */
export function namesOf(name: string, also = ""): Names {
  const shown = oneSpelling(split(name).join(" "));
  const own = shown.split(" ");
  const others = split(also).flatMap((word) => [word, oneSpelling(word)]);
  const all = [...new Set([...own, ...split(name), ...others])];
  return { shown, own, all, text: all.join(" ") };
}

/** How well names fit what was typed. Every typed word has to be found. */
export function fitting(query: string) {
  const typed = split(query).map((word) => ({
    // One or two letters are a word still being typed.
    begun: word.length < 3 ? fits.also : fits.partly,
    // A half typed word has no other spelling yet, so both forms are tried.
    forms: [oneSpelling(word), word.length > 4 ? word.replace(/s$/, "") : word],
  }));
  const wanted = oneSpelling(split(query).join(" "));
  return ({ shown, own, all, text }: Names): number => {
    if (!wanted) return fits.none;
    if (shown === wanted) return fits.exact;
    let worst: number = fits.words;
    for (const { begun, forms } of typed) {
      if (!forms.some((form) => text.includes(form))) return fits.none;
      const some = (
        words: string[],
        test: (word: string, form: string) => boolean,
      ) => words.some((word) => forms.some((form) => test(word, form)));
      const whole = (word: string, form: string) =>
        word === form ||
        word === form + "s" ||
        (han.test(form) && word.includes(form));
      const level = some(own, whole)
        ? fits.words
        : some(all, whole)
          ? fits.also
          : some(all, (word, form) => word.startsWith(form))
            ? begun
            : fits.inside;
      worst = Math.max(worst, level);
    }
    return worst === fits.words && shown.startsWith(wanted)
      ? fits.starts
      : worst;
  };
}

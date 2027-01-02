/** The most characters a name can have, as `characters` counts them. */
export const longestName = 30;

export const tidyName = (name: string) => name.replace(/\s+/g, " ").trim();

/**
 * Letters as a person counts them: accents, vowel signs, skin tones, flags and joined emoji belong
 * to the letter before. Hermes has no Intl.Segmenter.
 */
const character =
  /[\u{1F1E6}-\u{1F1FF}]{2}|.(?:[\p{M}\u{1F3FB}-\u{1F3FF}\u{E0020}-\u{E007F}]|\u200D.?)*/gsu;
export const characters = (text: string) => text.match(character)?.length ?? 0;

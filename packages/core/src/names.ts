/** The most characters a name can have, as `characters` counts them. */
export const longestName = 30;

export const tidyName = (name: string) =>
  name.normalize("NFC").replace(/\s+/g, " ").trim();

/**
 * Letters as a person counts them: accents, vowel signs, skin tones, flags and joined emoji belong
 * to the letter before, and so do consonants joined in scripts such as Devanagari. Hermes has no
 * Intl.Segmenter.
 */
const character =
  /[\u{1F1E6}-\u{1F1FF}]{2}|.(?:[\u094D\u09CD\u0ACD\u0B4D\u0C4D\u0D4D]\u200D?\p{L}|[\p{M}\u{1F3FB}-\u{1F3FF}\u{E0020}-\u{E007F}]|\u200D.?)*/gsu;
/** Different spellings of the same text count the same. */
export const characters = (text: string) =>
  text.normalize("NFC").match(character)?.length ?? 0;

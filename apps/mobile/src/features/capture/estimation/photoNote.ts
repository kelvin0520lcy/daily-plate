import { readable } from "@diary/core";

// Older versions of the scan service cut the note at 140 characters.
const cutLength = 130;

/** Drops a sentence that the service cut off, or ends it at a whole word. */
export function photoNote(text: string) {
  return text
    .split("\n")
    .map((line) => {
      const note = readable(line.trim());
      if (line.trim().length < cutLength || /[.!?)"”]$/.test(note)) return note;
      const whole = note.match(/^.*[.!?](?=\s)/)?.[0];
      return whole ?? note.replace(/[\s,;:]*\S*$/, "…");
    })
    .join("\n");
}

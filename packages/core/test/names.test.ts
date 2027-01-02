import test from "node:test";
import assert from "node:assert/strict";
import { characters, tidyName } from "../src";

test("names count the characters a person sees, in any script", () => {
  for (const [name, count] of [
    ["", 0],
    ["Kelvin", 6],
    ["李嘉文", 3],
    ["தமிழ்", 3],
    ["Zoë", 3],
    ["Zoe\u0308", 3],
    ["👩‍👩‍👧‍👦", 1],
    ["👍🏽", 1],
    ["❤️", 1],
    ["🇲🇾🇸🇬", 2],
    ["🏴󠁧󠁢󠁥󠁮󠁧󠁿", 1],
  ] as const)
    assert.equal(characters(name), count, name);
  const counted = new Intl.Segmenter("en", { granularity: "grapheme" });
  for (const name of ["Nguyễn Thị Ánh", "محمد", "김민준", "Ana 🧑🏾‍🍳"])
    assert.equal(characters(name), [...counted.segment(name)].length, name);
});

test("spaces around and inside a name are tidied", () => {
  assert.equal(tidyName("  李   Kelvin "), "李 Kelvin");
});

test("spellings that look the same count the same and are saved the same", () => {
  for (const name of ["김민준", "Zoë", "Nguyễn Thị Ánh"]) {
    const apart = name.normalize("NFD");
    assert.notEqual(apart, name);
    assert.equal(characters(apart), characters(name), name);
    assert.equal(tidyName(apart), name);
  }
  const counted = new Intl.Segmenter("en", { granularity: "grapheme" });
  for (const name of ["लक्ष्मी", "ক্ষমা", "ശ്രീ", "कृष्ण", "தமிழ்ச்செல்வி", "ప్రియ"])
    assert.equal(characters(name), [...counted.segment(name)].length, name);
});

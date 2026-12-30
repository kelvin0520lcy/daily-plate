import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { inSentence, listed, readable } from "@diary/core";
import { review, startDraft } from "../src/features/diary/draft";
import { preview } from "../src/features/diary/model";
import { mealTitle, shortName } from "../src/features/catalogue/model";
import { photoNote } from "../src/features/capture/estimation/photoNote";
import { usualAmounts } from "../src/features/capture/estimation/personalAmounts";

test("the app never separates words with a middle dot", () => {
  for (const root of ["apps/mobile/src", "packages/core/src"])
    for (const name of readdirSync(root, { recursive: true }) as string[]) {
      const file = join(root, name);
      // This file reads the names that older versions stored.
      if (!/\.tsx?$/.test(name) || file === "packages/core/src/text.ts")
        continue;
      assert.doesNotMatch(readFileSync(file, "utf8"), /·/, file);
    }
});

test("names saved by older versions read naturally and still match", () => {
  assert.equal(readable("Kaya · MyFCD"), "Kaya (MyFCD)");
  assert.equal(readable("Laksa · SG study · Tea"), "Laksa (SG study), Tea");
  assert.equal(readable("Rice · Egg"), "Rice, Egg");
  assert.equal(readable("Chicken rice"), "Chicken rice");
  assert.equal(shortName({ name: "Kaya · MyFCD" }), "Kaya (MyFCD)");
  assert.equal(mealTitle([{ name: "Kaya · MyFCD" }]), "Kaya");
  const food = (name: string, amount: number) => ({
    name,
    amount,
    basis: 100,
    values: { energy: 100 },
  });
  const old = { caption: "Rice · Kaya", items: [food("Kaya · MyFCD", 100)] };
  assert.deepEqual(
    usualAmounts("Rice, Kaya", [food("Kaya (MyFCD)", 90)], [old, old]),
    [100],
  );
});

test("a photo note cut by the scan service ends on a full sentence", () => {
  const whole =
    "One plate with roughly one mound of rice, a generous scoop of braised mince and one halved egg.";
  assert.equal(
    photoNote(whole + " The meat type and amount of oil in the bra"),
    whole,
  );
  assert.equal(photoNote(whole), whole);
  assert.equal(photoNote("One wrapped mini bar"), "One wrapped mini bar");
  const run = "rice and mince ".repeat(9) + "with bra";
  assert.equal(photoNote(run), "rice and mince ".repeat(9) + "with…");
  assert.equal(
    photoNote(whole + " The amount of oil in the bra\nAdjusted to 400 g."),
    whole + " The amount of oil in the bra\nAdjusted to 400 g.",
  );
});

test("sentences keep brand names and drop unknown parts", () => {
  assert.equal(inSentence("Boiled egg"), "boiled egg");
  assert.equal(inSentence("BBQ pork"), "BBQ pork");
  assert.equal(listed("Maxwell", undefined, "", "Today"), "Maxwell, Today");
});

test("editing an older meal shows the plain name and keeps its dish title", () => {
  const items = preview("2026-01-01", [
    { name: "Kaya · MyFCD", amount: 20, basis: 100, values: { energy: 280 } },
  ]);
  const meal = {
    id: "m",
    revision: 1,
    day: "2026-01-01",
    createdAt: "2026-01-01T00:00:00.000Z",
    zone: "UTC",
    photo: "AAAA",
    caption: "Kaya toast",
    items,
  };
  const draft = startDraft("2026-01-01", () => "op", meal);
  assert.equal(draft.inputs[0]!.name, "Kaya (MyFCD)");
  assert.equal(review(draft, "2026-01-01").command.caption, "Kaya toast");
});

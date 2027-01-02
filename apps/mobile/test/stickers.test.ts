import assert from "node:assert/strict";
import test from "node:test";
import { isMorning, usualBreakfasts } from "../src/features/diary/usual";
import { inOrder, kindOf, type Meal } from "../src/features/diary/model";
import { stickerFor } from "../src/ui/stickerFor";

test("a dish without its own drawing never borrows that of another dish", () => {
  for (const [name, sticker] of [
    ["Nasi lemak with fried chicken", "nasi-lemak"],
    ["Hainanese chicken rice", "chicken-rice"],
    ["Claypot chicken rice", "rice"],
    ["Curry laksa", "laksa"],
    ["Roti canai, Teh tarik", "roti"],
    ["White bread, Butter, Kaya", "toast"],
    ["Kaya toast, Kopi", "toast"],
    ["Fishball noodles", "fishball"],
    ["Mee rebus (SG study)", "noodles"],
    ["Iced Milo", "drink"],
    ["Teh", "kopi"],
    ["Rice cakes", "plate"],
    ["Gyudon", "rice"],
    ["Chicken katsu curry", "rice"],
    ["Curry udon", "noodles"],
    ["Yakisoba", "noodles"],
    ["Salmon sushi", "plate"],
    ["Chicken breast", "plate"],
    ["", "plate"],
  ] as const)
    assert.equal(stickerFor(name), sticker, name);
  assert.equal(stickerFor("Nasi lemak flavoured crisps", true), "packet");
});

const eaten = (
  day: string,
  clock: string,
  name: string,
  energy?: number,
): Meal =>
  ({
    id: day + clock,
    revision: 1,
    day,
    createdAt: new Date(day + "T" + clock + ":00+08:00").toISOString(),
    zone: "Asia/Kuala_Lumpur",
    items: [
      {
        name,
        basis: 100,
        amount: 100,
        values: {},
        scaled: energy === undefined ? {} : { energy },
      },
    ],
  }) as unknown as Meal;

test("a usual breakfast was eaten on two mornings, not twice in one", () => {
  const found = usualBreakfasts([
    [eaten("2026-07-01", "08:00", "Toast", 200)],
    [
      eaten("2026-07-02", "08:10", "Toast", 250),
      eaten("2026-07-02", "07:00", "Kopi", 90),
      eaten("2026-07-02", "09:00", "Kopi", 90),
    ],
    // Lunch, the night before, no numbers, and logged on another day.
    [
      eaten("2026-07-03", "12:30", "Rice", 400),
      eaten("2026-07-03", "02:00", "Satay", 300),
      eaten("2026-07-03", "08:00", "Mystery"),
    ],
    [
      eaten("2026-07-04", "12:30", "Rice", 400),
      eaten("2026-07-04", "02:00", "Satay", 300),
      eaten("2026-07-04", "08:00", "Mystery"),
    ],
    [
      { ...eaten("2026-07-05", "08:00", "Roti", 300), day: "2026-07-04" },
      { ...eaten("2026-07-06", "08:00", "Roti", 300), day: "2026-07-04" },
    ],
  ]);
  assert.deepEqual(
    found.map((meal) => [meal.items[0]!.name, meal.day]),
    [["Toast", "2026-07-02"]],
  );
});

test("breakfast is only offered on the morning of the day itself", () => {
  const at = (hour: number) => new Date(2026, 6, 2, hour, 30);
  assert.equal(isMorning(at(8), "2026-07-02"), true);
  assert.equal(isMorning(at(11), "2026-07-02"), false);
  assert.equal(isMorning(at(8), "2026-07-01"), false);
});

test("a meal without a kind goes by its clock, and a chosen kind always wins", () => {
  const day = "2026-07-02";
  for (const [clock, kind] of [
    ["03:59", "supper"],
    ["04:00", "breakfast"],
    ["11:00", "lunch"],
    ["15:00", "snack"],
    ["17:00", "dinner"],
    ["22:00", "supper"],
  ] as const)
    assert.equal(kindOf(eaten(day, clock, "Rice")), kind, clock);
  const noon = eaten(day, "12:00", "Rice");
  assert.equal(kindOf({ ...noon, kind: "other" }), "other");
  // Entered on another day, so nobody knows.
  assert.equal(kindOf({ ...noon, day: "2026-07-01" }), undefined);
});

test("the day runs from breakfast on, with meals of no known kind last", () => {
  const day = "2026-07-02";
  const names = inOrder([
    { ...eaten("2026-07-03", "09:00", "Unknown"), day },
    eaten(day, "23:00", "Satay"),
    { ...eaten(day, "08:00", "Curry"), kind: "dinner" },
    eaten(day, "13:30", "Tea"),
    eaten(day, "12:30", "Rice"),
  ]).map((meal) => meal.items[0]!.name);
  assert.deepEqual(names, ["Rice", "Tea", "Curry", "Satay", "Unknown"]);
});

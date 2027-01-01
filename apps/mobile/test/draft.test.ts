import test from "node:test";
import assert from "node:assert/strict";
import {
  addRecipe,
  bill,
  empty,
  rename,
  review,
  startDraft,
  titleText,
} from "../src/features/diary/draft";
import { mealSource } from "../src/features/catalogue/model";
import { averageSodium, type Meal } from "../src/features/diary/model";

const day = "2026-12-25";
function make() {
  const draft = startDraft(day, () => "id");
  draft.inputs = [
    {
      name: "  Snack  ",
      basis: "40",
      amount: "60",
      values: { sodium: "", protein: "1,5", energy: "0" },
    },
  ];
  return draft;
}
test("optional nutrients, decimal quantities and explicit zero survive review", () => {
  const result = review(make(), day);
  assert.equal(result.items[0]!.name, "Snack");
  assert.deepEqual(result.items[0]!.scaled, { protein: 2.25, energy: 0 });
});
test("no future days, invalid dates, text, negative values or partial numbers", () => {
  for (const date of ["2026-12-26", "2026-02-29", "25/12/26", ""])
    assert.throws(() => review({ ...make(), day: date }, day));
  for (const text of ["-1", "2g", "1.2.3", "1e2", " ", "Infinity", "0"]) {
    const draft = make();
    draft.inputs[0]!.amount = text;
    assert.throws(() => review(draft, day));
  }
});
test("edit preserves identity and timezone, copy gets a fresh ID and an independent draft", () => {
  const source: Meal = {
    id: "original",
    revision: 3,
    day,
    createdAt: "2026-12-25T01:00:00Z",
    zone: "Asia/Singapore",
    items: review(make(), day).items,
  };
  let i = 0;
  const uuid = () => String(++i);
  const edit = startDraft(day, uuid, source);
  const copy = startDraft(day, uuid, source, true);
  assert.equal(edit.id, source.id);
  assert.equal(edit.zone, source.zone);
  assert.equal(edit.revision, 3);
  assert.equal(copy.revision, 0);
  assert.notEqual(copy.id, source.id);
  assert.notEqual(copy.operation, edit.operation);
  copy.inputs[0]!.values.protein = "20";
  assert.equal(edit.inputs[0]!.values.protein, "1.5");
  assert.equal(source.items[0]!.values.protein, 1.5);
});
test("unknown amounts are estimates, never a paid bill, free and prepaid still win", () => {
  const draft = make();
  draft.inputs[0]!.name = "Chicken rice";
  const meal = review(draft, day);
  assert.deepEqual(meal.command.purchase, {
    kind: "estimated",
    currency: "SGD",
    cents: 425,
  });
  const edit = startDraft(day, () => "draft", {
    ...meal.command,
    items: meal.items,
  });
  assert.equal(edit.cost, "");
  assert.deepEqual(review(edit, day).command.purchase, meal.command.purchase);
  assert.equal(
    review({ ...draft, cost: "0" }, day).command.purchase?.kind,
    "paid",
  );
  assert.equal(
    review({ ...draft, prepaid: true }, day).command.purchase?.kind,
    "prepaid",
  );
  assert.deepEqual(
    review({ ...draft, currency: "MYR" }, day).command.purchase,
    { kind: "estimated", currency: "MYR", cents: 850 },
  );
});
test("blank prices are recalculated when the food changes, while unchanged orders retain their estimate", () => {
  const draft = make();
  draft.inputs[0]!.name = "Chicken rice";
  const meal = review(draft, day);
  const edit = startDraft(day, () => "id", {
    ...meal.command,
    items: meal.items,
  });
  edit.inputs[0]!.name = "Mini Snickers";
  assert.deepEqual(review(edit, day).command.purchase, {
    kind: "estimated",
    currency: "SGD",
    cents: 100,
  });
});
test("the editor catches impossible storage ranges before confirmation", () => {
  const draft = make();
  draft.inputs[0]!.amount = "10000000001";
  assert.throws(() => review(draft, day), /gram/i);
  assert.throws(
    () => review({ ...make(), stall: "a".repeat(101) }, day),
    /stall/i,
  );
});

test("photo labels follow portion edits and copies but never another food or a discarded photo", () => {
  const source: Meal = {
    id: "original",
    revision: 1,
    day,
    createdAt: "2027-01-02T01:00:00Z",
    zone: "Asia/Singapore",
    items: review(make(), day).items,
    photo: "/9j/AAAA",
    labels: [{ point: { x: 25, y: 50 }, uncertain: true }],
  };
  for (const copy of [true, false]) {
    const draft = startDraft(day, () => "copy", source, copy);
    draft.inputs[0]!.amount = "90";
    assert.deepEqual(review(draft, day).command.labels, source.labels);
    assert.equal(
      review({ ...draft, photo: undefined }, day).command.labels,
      undefined,
    );
    draft.inputs[0]!.name = "New ingredient";
    assert.equal(review(draft, day).command.labels, undefined);
  }
});

test("a repeated paid meal follows its new diary day, edits preserve the original receipt", () => {
  const source: Meal = {
    id: "one",
    revision: 1,
    day,
    zone: "UTC",
    createdAt: "2026-12-25T01:00:00Z",
    items: review(make(), day).items,
    purchase: { kind: "paid", currency: "MYR", cents: 350, date: day },
  };
  for (const copy of [true, false]) {
    const d = startDraft(day, () => "new", source, copy);
    d.day = "2026-12-24";
    assert.deepEqual(review(d, day).command.purchase, {
      ...source.purchase,
      date: copy ? d.day : day,
    });
  }
});
test("renaming a scanned dish removes the previous caption, pins and price hint", () => {
  const draft = {
    ...make(),
    dish: "Chicken rice",
    photo: "/9j/AAAA",
    originalNames: ["Snack"],
    labels: [{ point: null, uncertain: false }],
  };
  assert.equal(review(draft, day).command.caption, "Chicken rice");
  draft.inputs[0]!.name = "Kaya toast";
  const replacement = review(draft, day).command;
  assert.equal(replacement.caption, undefined);
  assert.equal(replacement.labels, undefined);
  assert.deepEqual(replacement.purchase, {
    kind: "estimated",
    currency: "SGD",
    cents: 250,
  });
});

test("manual nutrition is checked against the printed basis, not grams eaten", () => {
  for (const key of [
    "protein",
    "fat",
    "sugar",
    "carbs",
    "fibre",
    "saturatedFat",
    "sodium",
  ]) {
    const draft = make();
    draft.inputs[0]!.values = { [key]: key === "sodium" ? "80000" : "80" };
    assert.throws(() => review(draft, day), /cannot exceed/);
  }
  const draft = make();
  draft.inputs[0]!.amount = "1";
  draft.inputs[0]!.values = { protein: "40", sodium: "0" };
  assert.equal(review(draft, day).items[0]!.scaled.protein, 1);
  draft.inputs[0]!.values = { sugar: "5.05", carbs: "4.8" };
  assert.doesNotThrow(() => review(draft, day));
});
test("a price explicitly left unknown stays out of spending after edit or repeat", () => {
  const result = review({ ...make(), unknownPrice: true }, day);
  assert.equal(result.command.purchase, undefined);
  for (const copy of [true, false]) {
    const draft = startDraft(
      day,
      () => "new",
      { ...result.command, items: result.items },
      copy,
    );
    assert.equal(review(draft, day).command.purchase, undefined);
  }
});

test("percentages keep exact integers but never credit an unmet goal", async () => {
  const { percentOf, guide } = await import("@diary/core");
  assert.equal(percentOf(1380, 1200), 115);
  assert.equal(percentOf(2359, 2000), 118);
  assert.equal(percentOf(0, 0), 0);
  assert.equal(percentOf(99.99999999999999, 100), 99);
  assert.match(
    guide("sodium", 1380, true, { sodium: 1200 }),
    /115% of your 1,200 mg limit, 180 mg over/,
  );
  assert.doesNotMatch(
    guide("protein", 89.99999999, true, { protein: 90 }),
    /goal met/,
  );
});

test("draft recovery expires, stays in its session and never crosses a profile", async () => {
  const { holdDraft, pendingDraft, forgetDraft } =
    await import("../src/features/diary/pending");
  const session = {},
    other = {};
  const snapshot = { draft: make(), creating: false };
  holdDraft(session, snapshot, 0);
  assert.equal(pendingDraft(other, 10), undefined);
  assert.equal(
    pendingDraft(session, 10)?.draft.operation,
    snapshot.draft.operation,
  );
  assert.equal(pendingDraft(session, 25 * 60 * 60 * 1000), undefined);
  holdDraft(session, snapshot, 0);
  forgetDraft(session);
  assert.equal(pendingDraft(session, 1), undefined);
});

test("a stored meal is read back once the app restarts, then expires", async () => {
  const { holdDraft, pendingDraft, forgetDraft, storeDraft } =
    await import("../src/features/diary/pending");
  let row: { text: string; until: number } | undefined;
  let writes = 0;
  // Each start of the app opens the same file as a new session.
  const start = () => ({
    unfinished: {
      read: () => row,
      write(text: string, until: number) {
        writes++;
        row = { text, until };
      },
      clear() {
        row = undefined;
      },
    },
  });
  const first = start();
  const draft = make();
  holdDraft(first, { draft, creating: false }, 0);
  assert.equal(row, undefined);
  storeDraft(first, undefined, 0);
  storeDraft(first, undefined, 10);
  assert.equal(writes, 1);
  const second = start();
  assert.deepEqual(
    pendingDraft(second, 20)?.draft.inputs,
    JSON.parse(JSON.stringify(draft.inputs)),
  );
  // A photo meal doesn't push an older draft out of a running app.
  const photo = { draft: { ...make(), operation: "photo" }, creating: false };
  storeDraft(second, photo, 30);
  assert.equal(pendingDraft(second, 40)?.draft.operation, draft.operation);
  assert.equal(pendingDraft(start(), 40)?.draft.operation, "photo");
  forgetDraft(second, "photo");
  assert.equal(row, undefined);
  storeDraft(second, undefined, 50);
  assert.equal(pendingDraft(start(), 25 * 60 * 60 * 1000), undefined);
  assert.equal(row, undefined);
  row = { text: "{", until: 1e15 };
  assert.equal(pendingDraft(start(), 60), undefined);
  assert.equal(row, undefined);
});

test("export filenames describe the file and include a sortable UTC time", async () => {
  const { exportName } = await import("../src/platform/backup/exportName");
  const date = new Date("2026-12-30T09:05:06.003Z");
  assert.equal(
    exportName("plate", date),
    "DailyPlate-Backup-2026-12-30_09-05-06.003Z.plate",
  );
  assert.match(exportName("csv", date), /Summary-.*[.]csv$/);
  assert.match(exportName("json", date), /Diary-.*[.]json$/);
});

test("positions from older builds are dropped, also from a copy", () => {
  const meal = {
    id: "m",
    revision: 1,
    day,
    zone: "UTC",
    photo: "/9j/AAAA",
    labels: [{ point: { x: 10, y: 20 }, uncertain: true }],
    items: [],
  };
  const labels = (createdAt: string) =>
    startDraft(day, () => "id", { ...meal, createdAt }, true).labels;
  assert.deepEqual(labels("2026-12-29T10:00:00.000Z"), [
    { point: null, uncertain: true },
  ]);
  assert.deepEqual(labels("2027-01-02T10:00:00.000Z"), meal.labels);
});

test("the sodium average keeps days with missing values as a minimum", () => {
  const meals = (sodium?: number) => {
    const draft = make();
    const { items } = review(draft, day);
    return [
      {
        items: items.map((item) => ({ ...item, scaled: { sodium } })),
      } as unknown as Meal,
    ];
  };
  assert.equal(averageSodium([meals(2600)]), undefined);
  assert.deepEqual(averageSodium([meals(2600), [], meals(), meals(1400)]), {
    value: 2000,
    days: 2,
    complete: true,
  });
  assert.deepEqual(averageSodium([meals(2600), [...meals(1400), ...meals()]]), {
    value: 2000,
    days: 2,
    complete: false,
  });
});

const laksa = ["Rice noodles", "Coconut milk", "Prawns", "Boiled egg"].map(
  (name) => ({ name, basis: 100, amount: 90, values: { energy: 100 } }),
);
test("a recipe keeps its dish name and source through small edits", () => {
  const draft = addRecipe(
    startDraft(day, () => "id"),
    0,
    laksa,
    "Laksa",
  );
  const { command, items } = review(draft, day);
  assert.equal(command.caption, "Laksa");
  assert.equal(command.recipe, true);
  assert.equal(command.foods.length, 4);
  assert.equal(mealSource({ ...command, items }), "recipe estimate");
  const saved: Meal = { ...command, revision: 1, items };
  const edit = startDraft(day, () => "op", saved);
  edit.inputs = edit.inputs.filter((v) => v.name !== "Prawns");
  edit.inputs[0]!.amount = "150";
  assert.equal(review(edit, day).command.caption, "Laksa");
  // Nothing of the laksa is left, so its name would be wrong.
  edit.inputs = [{ ...edit.inputs[0]!, name: "Toast" }];
  const other = review(edit, day).command;
  assert.equal(other.caption, undefined);
  assert.equal(other.recipe, undefined);
});
test("a recipe added to other food names both", () => {
  const draft = make();
  draft.inputs = [{ ...draft.inputs[0]!, name: "Iced tea" }, empty()];
  const both = addRecipe(draft, 1, laksa, "Laksa");
  assert.equal(both.inputs.length, 5);
  const { command } = review(both, day);
  assert.equal(command.caption, "Iced tea + Laksa");
  assert.equal(command.recipe, undefined);
});
test("a typed meal name can be changed, cleared and typed with spaces", () => {
  const draft = addRecipe(
    startDraft(day, () => "id"),
    0,
    laksa,
    "Laksa",
  );
  assert.equal(titleText(rename(draft, "Katong ")), "Katong ");
  assert.equal(review(rename(draft, " "), day).command.caption, undefined);
  const early = rename({ ...draft, inputs: [empty(), empty()] }, "Lunch");
  assert.equal(titleText(early), "Lunch");
  early.inputs = draft.inputs;
  assert.equal(titleText(early), "Lunch");
});
test("renaming a meal after its foods changed drops the old photo labels", () => {
  const draft = {
    ...addRecipe(
      startDraft(day, () => "id"),
      0,
      laksa,
      "Laksa",
    ),
    photo: "/9j/AAAA",
    labels: laksa.map(() => ({ point: null, uncertain: false })),
  };
  assert.equal(rename(draft, "Curry laksa").labels, draft.labels);
  const fewer = { ...draft, inputs: draft.inputs.slice(1) };
  assert.equal(rename(fewer, "Curry laksa").labels, undefined);
});
test("a price can be corrected without the foods being valid", () => {
  const draft = { ...make(), revision: 1, stall: " Pine Market " };
  draft.inputs[0]!.amount = "";
  assert.deepEqual(bill({ ...draft, cost: "6.80" }), {
    stall: "Pine Market",
    purchase: { kind: "paid", currency: "SGD", cents: 680, date: day },
  });
  const unknown = bill({ ...draft, unknownPrice: true });
  assert.ok("purchase" in unknown && unknown.purchase === undefined);
  assert.throws(() => bill({ ...draft, cost: "abc" }));
});

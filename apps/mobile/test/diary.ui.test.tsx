import { useState } from "react";
import { WeekStrip } from "../src/features/diary/WeekStrip";
import config from "../app.json";
import { AccessibilityInfo, AppState, StyleSheet } from "react-native";
import {
  act,
  render,
  screen,
  fireEvent,
  waitFor,
  within,
} from "@testing-library/react-native";
import { type Book } from "../src/book";
import { AppShell } from "../src/shell/AppShell";
import { goalStore } from "./goalStore";
import { personStore } from "./personStore";
import {
  preview,
  type Diary,
  type Meal,
  StaleMeal,
} from "../src/features/diary/model";
import { Editor } from "../src/features/diary/Editor";
import { startDraft } from "../src/features/diary/draft";
import { DayView } from "../src/features/diary/DayView";
import {
  localDay,
  shift,
  shortDay,
  totals,
  type Food,
  type Goals,
} from "@diary/core";
import { DishSearch } from "../src/features/capture/camera/DishSearch";
import { ScrollToContext } from "../src/ui/BringIntoView";
import { WeightInput } from "../src/ui/WeightInput";
import { Field } from "../src/ui/controls";
import { SearchFoods } from "../src/features/catalogue";
import { FoodMatches } from "../src/features/catalogue/SearchFoods";
import { GoalBars } from "../src/ui/Macros";
import { Files } from "../src/features/backup";
import { WeekView } from "../src/features/insights";
import { Saved } from "../src/features/saved";

const press = async (name: string) =>
  fireEvent.press(screen.getByRole("button", { name }));
const type = async (label: string, value: string) =>
  fireEvent.changeText(screen.getByLabelText(label), value);

/** The Add button opens three ways to add a meal. */
const add = async (way = "Search or type") => {
  await press("Add meal");
  await press(way);
};

/** The Today page with one meal. */
const today = (foods: Food[], goals: Partial<Goals>, more: Food[][] = []) =>
  render(
    <DayView
      day="2026-01-01"
      today="2026-01-01"
      meals={[foods, ...more].map((items, i) => ({
        id: "meal" + i,
        revision: 1,
        day: "2026-01-01",
        createdAt: "",
        zone: "UTC",
        items: preview("2026-01-01", items),
      }))}
      goals={{ day: "2026-01-01", targets: {}, limits: {}, pins: [], ...goals }}
      orders={[]}
      mealsOn={() => []}
      goalOn={() => undefined}
      select={jest.fn()}
      open={jest.fn()}
      repeat={jest.fn()}
      again={jest.fn()}
      add={jest.fn()}
      addKind={jest.fn()}
      editGoals={jest.fn()}
      estimateGoals={jest.fn()}
      openSettings={jest.fn()}
    />,
  );

/** A meal's total, inside its chart. */
const total = (kcal: string) => {
  expect(screen.getAllByText(kcal + " kcal").length).toBeGreaterThan(0);
};

/** Opens a day from its small plate, in this week or the one before. */
const goTo = async (offset: number) => {
  const now = localDay(new Date());
  const name = new RegExp("^" + shortDay(shift(now, offset), now));
  if (!screen.queryByRole("button", { name })) await press("Previous week");
  await fireEvent.press(screen.getByRole("button", { name }));
};

async function setup(extra: Partial<Book> = {}) {
  const rows = new Map<string, Meal>();
  let n = 0;
  const diary: Diary = {
    recentEntries: () => [...rows.values()].filter((m) => !m.photo),
    packaged: (code) =>
      [...rows.values()]
        .flatMap((m) => m.items)
        .map(({ scaled, ...food }) => food)
        .findLast((f) => f.barcode === code),
    list: (day) => [...rows.values()].filter((m) => m.day === day),
    save: jest.fn(({ operation, foods, ...metadata }) => {
      rows.set(metadata.id, {
        ...metadata,
        revision: metadata.revision + 1,
        items: preview(metadata.day, foods),
      });
    }),
    remove: jest.fn((op, id) => {
      rows.delete(id);
    }),
  };
  const book: Book = {
    diary,
    library: { list: () => [], save: jest.fn(), remove: jest.fn() },
    goals: goalStore({ pins: ["sodium"] }),
    profile: { read: () => undefined, save: jest.fn(), remove: jest.fn() },
    person: personStore(),
    archive: { pick: jest.fn(), exportFile: jest.fn(), reset: jest.fn() },
    ...extra,
  };
  await render(
    <AppShell
      version={config.expo.version}
      book={book}
      onReset={jest.fn()}
      uuid={() => String(++n)}
      diary={diary}
    />,
  );
  return diary;
}
async function fill() {
  await add();
  await type("Food 1 name", "A");
  await type("Food 1 label grams", "40");
  await type("Food 1 eaten grams", "60");
  await type("Food 1 Energy", "160");
  await type("Food 1 Protein", "12");
  await press("Review meal");
}
test("invalid entries and cancelled previews never save", async () => {
  const diary = await setup();
  await add();
  await press("Review meal");
  expect(screen.getByRole("alert")).toBeTruthy();
  await press("Cancel");
  await fill();
  total("240");
  expect(screen.getByText("18 g")).toBeTruthy();
  await press("Cancel");
  expect(diary.save).not.toHaveBeenCalled();
});
test("manual confirmation, partial coverage, edit, copy and delete", async () => {
  const diary = await setup();
  await fill();
  await press("Back to edit");
  await press("Add food");
  await type("Food 2 name", "B");
  await type("Food 2 eaten grams", "100");
  await type("Food 2 Energy", "0");
  await type("Food 2 Protein", "0");
  await press("Food 2 more nutrients");
  await type("Food 2 Sodium", "200");
  await press("Review meal");
  expect(screen.getByText("At least 200 mg")).toBeTruthy();
  expect(screen.getByText("Known for 1 of 2 foods")).toBeTruthy();
  await press("Add to today");
  expect(diary.save).toHaveBeenCalledTimes(1);
  await press("Open A, B");
  await press("Edit");
  await type("Food 1 eaten grams", "40");
  await press("Review meal");
  await press("Save changes");
  total("160");
  await press("Open A, B");
  await press("Log again");
  await press("Change foods or date");
  await press("Yesterday");
  await press("Review meal");
  await press("Add to yesterday");
  await press("Jump to today");
  await press("Open A, B");
  await press("Delete");
  await press("Delete meal");
  expect(screen.getByText("Add your first meal today")).toBeTruthy();
  await goTo(-1);
  total("160");
});
test.each([
  { format: "without labels", labels: undefined },
  {
    format: "with overlapping legacy points",
    labels: [
      { point: { x: 50, y: 50 }, uncertain: true },
      { point: { x: 50, y: 50 }, uncertain: false },
    ],
  },
])(
  "reopen a saved photo $format without guessing positions",
  async ({ labels }) => {
    const diary = await setup();
    jest.spyOn(diary, "list").mockImplementation((day) => [
      {
        id: "saved",
        revision: 1,
        day,
        createdAt: "2026-12-28T12:00:00Z",
        zone: "UTC",
        photo: "/9j/AAAA",
        labels,
        items: preview(day, [
          {
            name: "Boiled egg",
            basis: 100,
            amount: 50,
            values: { protein: 13 },
          },
          {
            name: "Anchovies",
            basis: 100,
            amount: 8,
            values: { protein: 42.5 },
          },
        ]),
      },
    ]);
    await goTo(-1);
    await press("Open Boiled egg, Anchovies");
    await press("Enlarge meal photo");
    expect(screen.queryByLabelText("1, Boiled egg")).toBeNull();
    expect(
      screen.getByLabelText("Change Boiled egg").props.accessibilityHint,
    ).toContain("50 g");
    await press("Ingredient details");
    expect(screen.getByText(/6\.5 g/)).toBeTruthy();
    expect(screen.getByText(/3\.4 g/)).toBeTruthy();
    expect(diary.save).not.toHaveBeenCalled();
  },
);

test("a saved photo keeps its numbered foods and opens each from the dot", async () => {
  const diary = await setup();
  jest.spyOn(diary, "list").mockImplementation((day) => [
    {
      id: "saved",
      revision: 1,
      day,
      createdAt: "2027-01-02T12:00:00Z",
      zone: "UTC",
      photo: "/9j/AAAA",
      labels: [
        { point: { x: 20, y: 60 }, uncertain: false },
        { point: null, uncertain: false },
      ],
      items: preview(day, [
        { name: "Egg", basis: 100, amount: 50, values: { energy: 155 } },
        { name: "Oil", basis: 100, amount: 8, values: { energy: 884 } },
      ]),
    },
  ]);
  await goTo(-1);
  await press("Open Egg, Oil");
  await press("Enlarge meal photo");
  await fireEvent(screen.getByTestId("marked-photo"), "layout", {
    nativeEvent: { layout: { width: 300 } },
  });
  expect(screen.queryByLabelText("2, Oil")).toBeNull();
  await press("1, Egg");
  expect(
    screen.getByRole("button", { name: "1, Egg", selected: true }),
  ).toBeTruthy();
  expect(screen.getByLabelText("Change Oil").props.accessibilityHint).toContain(
    "Not marked on the photo, 8 g",
  );
  // A food in the table opens the form that can change it.
  await press("Change Egg");
  expect(screen.getByLabelText("Food 1 eaten grams").props.value).toBe("50");
});

test("the add button offers each way of logging and closes again", async () => {
  await setup();
  await press("Add meal");
  for (const name of ["Take a photo", "Scan a barcode", "Search or type"])
    expect(screen.getByRole("button", { name })).toBeTruthy();
  await press("Close");
  await press("Add meal");
  await press("Scan a barcode");
  expect(screen.getByLabelText("Barcode")).toBeTruthy();
});

test("a day in the week chart shows its meals before it opens the diary", async () => {
  await setup();
  await goTo(-1);
  await fill();
  await press("Add to yesterday");
  await press("Progress");
  expect(screen.getByText("Only one meal was logged this day.")).toBeTruthy();
  total("240");
  await press("Open this day");
  expect(screen.getByRole("button", { name: "Open A" })).toBeTruthy();
});

test("failed saves keep drafts and stale revisions offer a reload", async () => {
  const diary = await setup();
  await fill();
  (diary.save as jest.Mock)
    .mockImplementationOnce(() => {
      throw Error("disk");
    })
    .mockImplementationOnce(() => {
      throw new StaleMeal();
    });
  await press("Add to today");
  total("240");
  await press("Add to today");
  await press("Reload diary");
  expect(screen.getByText("Add your first meal today")).toBeTruthy();
});

test("saved breakfast takes two taps and changing the next portion does not alter it", async () => {
  const breakfast = {
    id: "fav",
    title: "Breakfast",
    purchase: {
      kind: "estimated" as const,
      cents: 500,
      currency: "SGD" as const,
    },
    version: 1,
    foods: [{ name: "Egg", basis: 100, amount: 50, values: { energy: 150 } }],
  };
  const library = {
    list: () => [breakfast],
    save: jest.fn(),
    remove: jest.fn(),
  };
  const diary = await setup({ library });
  await press("Log again, Breakfast");
  expect(diary.save).not.toHaveBeenCalled();
  await press("Add to today");
  expect(diary.save).toHaveBeenCalledTimes(1);
  await press("Log again, Breakfast");
  await press("Change foods or date");
  await type("Food 1 eaten grams", "100");
  await type("Meal price in SGD", "5.50");
  await press("Review meal");
  await press("Add to today");
  expect(screen.getByText("225")).toBeTruthy();
  expect(screen.getByText("kcal eaten")).toBeTruthy();
  expect(
    screen.getByLabelText(/Paid S\$5\.50, Estimated S\$5\.00/),
  ).toBeTruthy();
  expect(library.save).not.toHaveBeenCalled();
  expect(breakfast.foods[0]!.amount).toBe(50);
  await press("Log again, Breakfast");
  await press("Update saved meal");
  expect(library.save).not.toHaveBeenCalled();
  await press("Confirm replacement");
  expect(library.save).toHaveBeenCalledWith(
    expect.objectContaining({ id: "fav", version: 2 }),
  );
});
test("a repeated meal is checked first and takes another portion and price", async () => {
  const diary = await setup({ goals: goalStore({ limits: { SGD: 2000 } }) });
  await fill();
  await press("Add to today");
  await press("Open A");
  await press("Log again");
  expect(screen.getByText("Same as last time?")).toBeTruthy();
  expect(screen.getByText("Not saved yet")).toBeTruthy();
  await press("½ serving");
  expect(screen.getByText("120")).toBeTruthy();
  // The estimate made for the first one counts again when this is saved.
  await fireEvent.press(screen.getByLabelText(/^Will add, about S\$/));
  await type("Meal price in SGD", "x");
  expect(screen.getByRole("alert")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Add to today" })).toBeDisabled();
  await type("Meal price in SGD", "0");
  expect(screen.getByLabelText("Price, S$0.00")).toBeTruthy();
  await type("Meal price in SGD", "3");
  expect(screen.getByLabelText("Will add, S$3.00")).toBeTruthy();
  expect(diary.save).toHaveBeenCalledTimes(1);
  // A button that has just changed ignores a double tap.
  await act(() => new Promise((ready) => setTimeout(ready, 550)));
  await press("Add to today");
  const [first, second] = jest.mocked(diary.save).mock.calls.map(([c]) => c);
  expect(second!.id).not.toBe(first!.id);
  expect(second).toMatchObject({
    revision: 0,
    foods: [{ name: "A", amount: 30 }],
    purchase: { kind: "paid", cents: 300, currency: "SGD" },
  });
  expect(first!.foods[0]!.amount).toBe(60);
});
test("leftovers can be logged again without adding their price", async () => {
  const save = jest.fn();
  await setup({
    goals: goalStore({ limits: { SGD: 2000 } }),
    library: { list: () => [], save, remove: jest.fn() },
  });
  await fill();
  await press("Add to today");
  await press("Open A");
  await press("Log again");
  // The price counts again unless someone says otherwise.
  const adds = screen.getByLabelText(/^Will add, about S\$/).props
    .accessibilityLabel as string;
  expect(screen.getByLabelText(/^Price, Add about S\$/)).toBeSelected();
  await press("½ serving");
  expect(screen.getByLabelText(adds)).toBeTruthy();
  const paid = () =>
    fireEvent.press(
      screen.getByRole("button", { name: "Price, Already paid" }),
    );
  await paid();
  expect(screen.queryByLabelText(/^Will add/)).toBeNull();
  await fireEvent.press(screen.getByLabelText(/^Price, Add about S\$/));
  expect(screen.getByLabelText(adds)).toBeTruthy();
  await paid();
  // Only this meal was paid for. A favourite is bought again.
  await press("Save as favourite");
  await press("Save to library");
  expect(save).toHaveBeenCalledWith(
    expect.objectContaining({
      purchase: expect.objectContaining({ kind: "estimated" }) as unknown,
    }),
  );
});
test("an already paid meal is saved outside spending", async () => {
  const diary = await setup({ goals: goalStore({ limits: { SGD: 2000 } }) });
  await fill();
  await press("Add to today");
  await press("Open A");
  await press("Log again");
  await press("Price, Already paid");
  await act(() => new Promise((ready) => setTimeout(ready, 550)));
  await press("Add to today");
  const [first, second] = jest.mocked(diary.save).mock.calls.map(([c]) => c);
  expect(first!.purchase).toMatchObject({ kind: "estimated" });
  expect(second!.purchase).toEqual({ kind: "prepaid" });
});
test("a meal without a photo is logged from memory with its size and rice", async () => {
  const diary = await setup();
  await press("Lunch, not recorded");
  await press("Forgot the photo?");
  expect(screen.getByText("What did you have for lunch?")).toBeTruthy();
  await type("Search dishes", "duck rice");
  await press("Use Duck rice (recipe estimate)");
  await press("Rice, Half");
  await press("Portion, Large");
  expect(screen.getByText(/^Likely .* to .* kcal$/)).toBeTruthy();
  expect(diary.save).not.toHaveBeenCalled();
  // Back returns to what was found, not to the diary.
  await press("Cancel");
  expect(screen.getByLabelText("Search dishes").props.value).toBe("duck rice");
  await press("Use Duck rice (recipe estimate)");
  await press("Rice, None");
  await press("Add to today");
  const [saved] = jest.mocked(diary.save).mock.calls.at(-1)!;
  expect(saved).toMatchObject({
    caption: "Duck rice",
    kind: "lunch",
    memory: { served: expect.any(Array) },
    photo: undefined,
  });
  expect(saved.foods.some((food) => food.source?.id === "168878")).toBe(false);
  expect(screen.getByText(/from memory/)).toBeTruthy();
});
test("a usual dish is offered from memory without its old photo", async () => {
  const diary = await setup();
  await fill();
  await press("Add to today");
  await press("Add meal");
  await press("Forgot the photo?");
  await press("I had A");
  expect(screen.getByText("Normal is your usual portion, 60 g.")).toBeTruthy();
  expect(screen.queryByText("How much of the rice did you eat?")).toBeNull();
  await press("Portion, Small");
  await act(() => new Promise((ready) => setTimeout(ready, 550)));
  await press("Add to today");
  const [saved] = jest.mocked(diary.save).mock.calls.at(-1)!;
  expect(saved).toMatchObject({
    memory: { served: [{ amount: 60 }] },
    foods: [{ amount: 45 }],
  });
  // Small was this time's portion, not the usual one.
  await press("Add meal");
  await press("Forgot the photo?");
  await press("I had A");
  expect(screen.getByText("Normal is your usual portion, 60 g.")).toBeTruthy();
});
test("sushi asks for the number of pieces, and Log again keeps the range", async () => {
  const diary = await setup();
  await press("Add meal");
  await press("Forgot the photo?");
  await type("Search dishes", "sushi, assorted");
  await fireEvent.press(screen.getAllByText("Sushi, assorted")[0]!);
  expect(screen.getByText("How many pieces did you have?")).toBeTruthy();
  expect(screen.getByText("Not chosen yet")).toBeTruthy();
  expect(screen.queryByText(/^Likely/)).toBeNull();
  expect(screen.getByRole("button", { name: "Add to today" })).toBeDisabled();
  await press("8 pieces");
  await press("One more");
  await act(() => new Promise((ready) => setTimeout(ready, 550)));
  await press("Add to today");
  const [saved] = jest.mocked(diary.save).mock.calls.at(-1)!;
  expect(saved.foods[0]!.amount).toBe(270);
  await press("Open Sushi, assorted");
  await act(() => new Promise((ready) => setTimeout(ready, 550)));
  await press("Log again");
  expect(screen.getByText("Same as last time?")).toBeTruthy();
  expect(screen.getByText(/^Likely/)).toBeTruthy();
  expect(screen.getByText("270 g, from memory")).toBeTruthy();
});
test("goals, budget, weekly screen and manual prepaid entry", async () => {
  const set = jest.fn();
  await setup({
    goals: goalStore({}, set),
  });
  await press("Settings");
  await press("Daily goals");
  await type("SGD limit", "12.30");
  await type("Protein (g)", "80");
  await press("Save goals");
  expect(set).toHaveBeenCalledWith(
    expect.objectContaining({
      limits: { SGD: 1230 },
      targets: { protein: 80 },
    }),
  );
  expect(screen.getByRole("header", { name: "Settings" })).toBeTruthy();
  await press("Back");
  await fill();
  await press("Back to edit");
  await press("Prepaid");
  await press("Review meal");
  await press("Add to today");
  expect(screen.getByText(/1 meal prepaid/)).toBeTruthy();
  await press("Progress");
  expect(screen.getByText("1 of 7 days logged")).toBeTruthy();
  // Today alone is no average.
  total("240");
  expect(screen.getByText("Other totals today")).toBeTruthy();
  await press("Previous week");
  expect(screen.getByText("0 of 7 days logged")).toBeTruthy();
  expect(screen.queryByText("Other totals today")).toBeNull();
  expect(screen.getByText("No meals logged")).toBeTruthy();
});
test("backup preview must be confirmed and reset needs an exact phrase", async () => {
  const apply = jest.fn();
  const archive = {
    pick: jest.fn(async () => ({ count: 2, goals: 1, orders: 1, apply })),
    reset: jest.fn(),
    exportFile: jest.fn(async () => true),
  };
  await setup({ archive });
  await press("Settings");
  await press("Backup & restore");
  await press("Export JSON backup");
  await press("Export CSV summary");
  expect(archive.exportFile.mock.calls).toHaveLength(2);
  await press("Restore from JSON");
  await press("Keep current diary");
  expect(apply).not.toHaveBeenCalled();
  await press("Restore from JSON");
  await press("Replace diary");
  expect(apply).toHaveBeenCalledTimes(1);
  await press("Settings");
  await press("Backup & restore");
  await press("Reset local data");
  await press("Erase current diary");
  expect(archive.reset).not.toHaveBeenCalled();
  await type("Type ERASE to confirm", "ERASE");
  await press("Erase current diary");
  expect(archive.reset).toHaveBeenCalledTimes(1);
});
test("making a recipe from catalogue food stays out of the diary", async () => {
  const library = { list: () => [], save: jest.fn(), remove: jest.fn() };
  const diary = await setup({ library });
  await press("Meals");
  await press("Create saved meal");
  await press("Find a food");
  await type("Search foods and dishes", "rice white");
  await fireEvent.press(screen.getByText("White rice"));
  await press("Review meal");
  await press("Name saved meal");
  await press("Recipe options");
  await press("Recipe");
  await type("Order name", "Rice batch");
  await type("Cooked batch (g)", "120");
  await type("Portion (g)", "60");
  await press("Save to library");
  expect(library.save).toHaveBeenCalledWith(
    expect.objectContaining({
      title: "Rice batch",
      yieldGrams: 120,
      portion: 60,
    }),
  );
  expect(diary.save).not.toHaveBeenCalled();
});
test("typed UPC matches a saved EAN, remains editable and needs confirmation", async () => {
  const diary = await setup({
    library: {
      list: () => [
        {
          id: "a",
          version: 1,
          title: "Oats",
          foods: [
            {
              barcode: "0001234567890",
              name: "Oats",
              amount: 50,
              basis: 100,
              values: { energy: 200 },
            },
          ],
        },
      ],
      save: jest.fn(),
      remove: jest.fn(),
    },
  });
  await add();
  await press("Packaged food");
  await type("Barcode", "001234567890");
  await press("Use Oats");
  expect(screen.getByLabelText("Food 1 name").props.value).toBe("Oats");
  await press("Review meal");
  total("100");
  expect(diary.save).not.toHaveBeenCalled();
});
test("primary button opens the meal camera without packaged foods or samples", async () => {
  await setup();
  await add("Take a photo");
  expect(screen.getByRole("header", { name: "Add a photo" })).toBeTruthy();
  expect(screen.queryByText("Scan barcode")).toBeNull();
  expect(screen.queryByText("Try sample plate")).toBeNull();
});
test("settings displays the build version", async () => {
  await setup();
  await press("Settings");
  expect(screen.getByText("Version " + config.expo.version)).toBeTruthy();
  expect(screen.queryByText(/USDA FoodData Central/)).toBeNull();
  await press("About Daily Plate");
  expect(
    screen.getByRole("button", { name: "About Daily Plate", expanded: true }),
  ).toBeTruthy();
  expect(screen.getByText(/SR Legacy 2018/)).toBeTruthy();
});
test("sodium shows beside its limit and other nutrients are one tap away", async () => {
  await today(
    [
      {
        name: "Soup",
        amount: 100,
        basis: 100,
        values: { sodium: 1582, fibre: 6 },
      },
    ],
    { pins: ["sodium"] },
  );
  expect(screen.getByText("1,582 mg")).toBeTruthy();
  expect(screen.getByText("of 2,000 mg")).toBeTruthy();
  await press("More nutrients");
  expect(screen.getByText(/19 g to go/)).toBeTruthy();
});

test("leaving the erase screen invalidates the confirmation", async () => {
  const reset = jest.fn();
  await setup({ archive: { reset, exportFile: jest.fn(), pick: jest.fn() } });
  await press("Settings");
  await press("Backup & restore");
  await press("Reset local data");
  await type("Type ERASE to confirm", "ERASE");
  await press("Keep diary");
  await press("Reset local data");
  expect(
    screen.getByRole("button", { name: "Erase current diary" }),
  ).toBeDisabled();
  expect(reset).not.toHaveBeenCalled();
});

test("failed erasure is reported separately from success", async () => {
  const reset = jest.fn();
  await render(
    <Files
      archive={{
        reset: async () => {
          throw Error("unavailable");
        },
        pick: jest.fn(),
        exportFile: jest.fn(),
      }}
      lock={jest.fn()}
      reset={reset}
      done={jest.fn()}
    />,
  );
  await press("Reset local data");
  await type("Type ERASE to confirm", "ERASE");
  await press("Erase current diary");
  expect(reset).toHaveBeenCalledWith(false);
});
test("manual editing reads the saved ingredient list once and skips photos", async () => {
  const list = jest.fn(() => []);
  await setup({ library: { list, save: jest.fn(), remove: jest.fn() } });
  list.mockClear();
  await add();
  await type("Food 1 name", "Milk");
  await type("Food 1 eaten grams", "50");
  expect(list).toHaveBeenCalledTimes(1);
  expect(list).toHaveBeenCalledWith(false);
});
test("saved search filters recent photos by caption and ingredient", async () => {
  const list = jest.fn(() => []);
  const meal = {
    id: "m",
    caption: "Chicken rice",
    revision: 1,
    day: "2026-01-01",
    zone: "UTC",
    createdAt: "",
    photo: "/9j/AAAA",
    items: preview("2026-01-01", [
      { name: "Cucumber", basis: 100, amount: 15, values: { energy: 10 } },
    ]),
  };
  await render(
    <Saved
      recent={[meal]}
      reuse={jest.fn()}
      library={{ list, save: jest.fn(), remove: jest.fn() }}
      create={jest.fn()}
      edit={jest.fn()}
      repeat={jest.fn()}
    />,
  );
  await type("Find a saved meal", "coffee");
  expect(screen.queryByText("Chicken rice")).toBeNull();
  await type("Find a saved meal", "cucumber");
  expect(screen.getByText("Chicken rice")).toBeTruthy();
  expect(screen.queryByText(/No matches/)).toBeNull();
  expect(list).toHaveBeenCalledTimes(1);
});
test("personal search results do not also report no matches", async () => {
  const library = {
    list: () => [
      {
        id: "unique",
        version: 1,
        title: "Dish",
        foods: [
          {
            name: "Custom bun",
            amount: 60,
            basis: 100,
            values: { protein: 10 },
          },
        ],
      },
    ],
    save: jest.fn(),
    remove: jest.fn(),
  };
  await setup({ library });
  await add();
  await type("Search foods and dishes", "Custom bun");
  expect(screen.getByText("Custom bun")).toBeTruthy();
  expect(screen.queryByText(/No match\./)).toBeNull();
});
test("recipe editor accepts decimal commas but rejects exponents", async () => {
  const save = jest.fn();
  await setup({ library: { list: () => [], save, remove: jest.fn() } });
  await fill();
  await press("Save as favourite");
  await press("Recipe options");
  await press("Recipe");
  await type("Cooked batch (g)", "1e3");
  await type("Portion (g)", "20");
  await press("Save to library");
  expect(save).not.toHaveBeenCalled();
  await type("Cooked batch (g)", "80,5");
  await type("Portion (g)", "40,25");
  await press("Save to library");
  expect(save).toHaveBeenCalledWith(
    expect.objectContaining({ yieldGrams: 80.5, portion: 40.25 }),
  );
});

test("a priced favourite stays a repeat shortcut even with active budgets", async () => {
  await setup({
    goals: goalStore({ limits: { SGD: 600 }, targets: { energy: 550 } }),
    library: {
      list: () => [
        {
          id: "meal",
          version: 1,
          title: "Lunch",
          foods: [
            {
              name: "Rice",
              basis: 100,
              amount: 100,
              values: { energy: 500, protein: 15 },
            },
          ],
          purchase: {
            kind: "paid",
            currency: "SGD",
            cents: 550,
            date: "2026-01-01",
          },
        },
      ],
      save: jest.fn(),
      remove: jest.fn(),
    },
  });
  expect(screen.queryByText(/Fits today/)).toBeNull();
  expect(screen.getByText("My favourites")).toBeTruthy();
  await press("Log again, Lunch");
  expect(screen.getByText("Add to today")).toBeTruthy();
});

test("portable backup requires matching secrets and replaces photos only after explicit review", async () => {
  const save = jest.fn(),
    apply = jest.fn(),
    discard = jest.fn();
  const unlock = jest.fn(async (secret: string) => {
    if (secret !== "Synthetic-only-123") throw Error("sensitive file path");
    return {
      photos: 3,
      profile: false,
      count: 2,
      orders: 1,
      goals: 1,
      apply,
      discard,
    };
  });
  const archive = {
    reset: jest.fn(),
    exportFile: jest.fn(),
    pick: jest.fn(),
    secure: { save, pick: async () => ({ unlock }) },
  };
  await setup({ archive });
  await fill();
  await press("Add to today");
  await press("Open A");
  await press("Edit");
  await type("Food 1 name", "Before restore");
  await press("Cancel");
  await press("Back");
  await press("Settings");
  await press("Backup & restore");
  expect(screen.queryByText("Export JSON backup")).toBeNull();
  expect(screen.queryByText("Reset local data")).toBeNull();
  await press("More data options");
  expect(screen.getByText("Export JSON backup")).toBeTruthy();
  await press("More data options");
  await press("Create encrypted backup");
  expect(screen.getByLabelText("Backup passphrase").props.secureTextEntry).toBe(
    true,
  );
  await type("Backup passphrase", "Synthetic-only-123");
  await type("Repeat passphrase", "not the same");
  expect(
    screen.getByRole("button", { name: "Choose backup folder" }),
  ).toBeDisabled();
  await type("Repeat passphrase", "Synthetic-only-123");
  await press("Choose backup folder");
  expect(save).toHaveBeenCalledTimes(1);
  expect(archive.exportFile).not.toHaveBeenCalled();
  await press("Restore encrypted backup");
  await type("Backup passphrase", "Incorrect-secret");
  await press("Unlock backup");
  expect(screen.queryByText(/sensitive file path/)).toBeNull();
  expect(screen.getByLabelText("Backup passphrase").props.value).toBe("");
  expect(apply).not.toHaveBeenCalled();
  await type("Backup passphrase", "Synthetic-only-123");
  await press("Unlock backup");
  expect(screen.getByText(/unfinished meal will be discarded/)).toBeTruthy();
  expect(screen.getByText(/3 photos/)).toBeTruthy();
  expect(apply).not.toHaveBeenCalled();
  await press("Keep current diary");
  expect(discard).toHaveBeenCalled();
  await press("Restore encrypted backup");
  await type("Backup passphrase", "Synthetic-only-123");
  await press("Unlock backup");
  await press("Replace diary");
  expect(apply).toHaveBeenCalledTimes(1);
  expect(screen.queryByText("Resume")).toBeNull();
});

test("backgrounding expires decrypted previews and clears backup secrets", async () => {
  const spy = jest.spyOn(AppState, "addEventListener");
  const discard = jest.fn(),
    apply = jest.fn();
  try {
    await render(
      <Files
        archive={{
          reset: jest.fn(),
          pick: jest.fn(),
          exportFile: jest.fn(),
          secure: {
            save: jest.fn(),
            pick: async () => ({
              unlock: async () => ({
                count: 3,
                orders: 0,
                goals: 0,
                photos: 0,
                profile: false,
                discard,
                apply,
              }),
            }),
          },
        }}
        done={jest.fn()}
        reset={jest.fn()}
        lock={jest.fn()}
      />,
    );
    await press("Restore encrypted backup");
    const handler = spy.mock.calls.findLast(
      (call) => call[0] === "change",
    )![1] as (s: string) => void;
    await type("Backup passphrase", "SyntheticPassOnly");
    await act(async () => handler("background"));
    expect(screen.getByLabelText("Backup passphrase").props.value).toBe("");
    await act(async () => handler("active"));
    await type("Backup passphrase", "SyntheticPassOnly");
    await press("Unlock backup");
    expect(screen.getByText("Replace diary")).toBeTruthy();
    await act(async () => handler("background"));
    expect(screen.queryByText("Replace diary")).toBeNull();
    expect(discard).toHaveBeenCalledTimes(1);
    expect(apply).not.toHaveBeenCalled();
  } finally {
    spy.mockClear();
  }
});
test("restore requires sync to be off, export remains available", async () => {
  const pick = jest.fn();
  await render(
    <Files
      syncing
      archive={{
        reset: jest.fn(),
        exportFile: jest.fn(),
        pick,
        secure: { save: jest.fn(), pick },
      }}
      lock={jest.fn()}
      reset={jest.fn()}
      done={jest.fn()}
    />,
  );
  await press("More data options");
  await press("Restore from JSON");
  await press("Restore encrypted backup");
  expect(pick).not.toHaveBeenCalled();
  await press("Create encrypted backup");
  expect(screen.getByLabelText("Backup passphrase")).toBeTruthy();
});

test("the plate never claims what is left when a food has no numbers", async () => {
  await today(
    [
      {
        name: "Soup",
        amount: 100,
        basis: 100,
        values: { energy: 400, sodium: 1582 },
      },
      { name: "Rice", amount: 100, basis: 100, values: { protein: 3 } },
    ],
    { targets: { energy: 2000, sodium: 1800 }, pins: ["sodium"] },
  );
  expect(screen.getByText("1 of 2 foods known")).toBeTruthy();
  expect(screen.queryByText("kcal left")).toBeNull();
  expect(screen.queryByLabelText(/Energy, .*%/)).toBeNull();
  expect(screen.queryByLabelText(/Sodium, .*%/)).toBeNull();
});

test("a known amount past its limit shows even when other foods lack data", async () => {
  await today(
    [
      {
        name: "Laksa",
        amount: 100,
        basis: 100,
        values: { energy: 881, sodium: 1380 },
      },
      { name: "Fruit", amount: 100, basis: 100, values: { protein: 1 } },
    ],
    { targets: { energy: 800, sodium: 1200 }, pins: ["sodium"] },
  );
  expect(screen.getByText("At least 180 mg over")).toBeTruthy();
  expect(
    screen.getByLabelText(
      "Sodium 1,380 mg, limit 1,200 mg, at least 180 mg over",
    ),
  ).toBeTruthy();
  expect(screen.getByText("81")).toBeTruthy();
  expect(screen.getByText("kcal over")).toBeTruthy();
});

test("the plate counts down to the goal and the week tabs name the active series", async () => {
  const page = await today(
    [
      {
        name: "Sample",
        basis: 100,
        amount: 100,
        values: { energy: 1200, protein: 75 },
      },
    ],
    { targets: { energy: 2000, protein: 60 } },
  );
  expect(
    screen.getByLabelText("Energy, 60% of goal, Today: 800 kcal left of 2,000"),
  ).toBeTruthy();
  expect(screen.getByText("Goal met")).toBeTruthy();
  expect(screen.getByText("800")).toBeTruthy();
  expect(screen.getByText("kcal left")).toBeTruthy();
  await page.unmount();
  await setup();
  await press("Progress");
  expect(
    screen.getByRole("button", { name: "Energy", selected: true }),
  ).toBeTruthy();
  await press("Protein");
  expect(
    screen.getByRole("button", { name: "Protein", selected: true }),
  ).toBeTruthy();
});

test("scan usage is opt-in, reports the personal allowance and handles an offline retry", async () => {
  const quota = jest
    .fn()
    .mockRejectedValueOnce(new Error("private"))
    .mockResolvedValue({ used: 5, limit: 60 });
  const login = Object.assign(jest.fn(), { resume: () => jest.fn(), quota });
  const book = {
    diary: { list: () => [] },
    library: { list: () => [] },
    profile: { read: () => undefined },
    person: personStore(),
    goals: goalStore(),
  } as unknown as Book;
  await render(
    <AppShell
      book={book}
      login={login}
      diary={book.diary}
      uuid={() => "1"}
      onReset={jest.fn()}
      version="test"
    />,
  );
  await press("Settings");
  expect(quota).not.toHaveBeenCalled();
  await press("Check scan limit");
  await screen.findByText(/Could not check/);
  await press("Check scan limit");
  await screen.findByText(/55 of 60 scans left/);
  expect(screen.queryByText("private")).toBeNull();
});

test("recent manual meals are searchable, previewed and copied independently", async () => {
  const diary = await setup();
  await fill();
  await press("Add to today");
  await press("Meals");
  await type("Find a saved meal", "missing");
  expect(screen.getByText(/No matches/)).toBeTruthy();
  await type("Find a saved meal", "a");
  await press("Log again, A");
  expect(diary.save).toHaveBeenCalledTimes(1);
  await press("Add to today");
  expect(screen.getByText("480")).toBeTruthy();
  await press("Meals");
  expect(screen.getAllByLabelText("Log again, A")).toHaveLength(1);
});

test("progress uses the protein goal on the logged date and labels incomplete days", async () => {
  await setup({
    goals: goalStore({ targets: { protein: 18 } }),
  });
  await fill();
  await press("Add to today");
  await press("Progress");
  await press("Protein");
  expect(
    screen.getByText("Protein goal met on 1\u00a0of\u00a01\u00a0day"),
  ).toBeTruthy();
  await press("Previous week");
  expect(screen.queryByText(/Protein goal met/)).toBeNull();
});
test("manual dish search preserves precision and uses the reference for the amount eaten", async () => {
  const diary = await setup();
  await add();
  await type("Search foods and dishes", "mi rebus");
  await press("Use Mee rebus (SG study)");
  expect(screen.getByLabelText("Food 1 Energy").props.value).toBe("656.56");
  expect(screen.getByLabelText("Food 1 Protein").props.value).toBe("21.53");
  expect(screen.getByLabelText("Food 1 eaten grams").props.value).toBe("582");
  await type("Food 1 eaten grams", "291");
  await press("Review meal");
  total("328");
  expect(diary.save).not.toHaveBeenCalled();
  await press("Add to today");
  const food = (diary.save as jest.Mock).mock.calls[0][0].foods[0];
  expect(food.values.energy).toBeCloseTo((472 / 4.184) * 5.82, 9);
  expect(food.values.sodium).toBe(1170);
});
test("a known food only asks for the weight and every nutrient follows it", async () => {
  const diary = await setup();
  await add();
  await type("Search foods and dishes", "chicken breast");
  await fireEvent.press(screen.getByText("Chicken breast"));
  expect(screen.getByText("In 100 g")).toBeTruthy();
  total("165");
  expect(screen.queryByLabelText("Food 1 Protein")).toBeNull();
  await type("Food 1 eaten grams", "180");
  total("297");
  expect(screen.getByText("55.8 g")).toBeTruthy();
  expect(screen.getByText("Sodium 133 mg")).toBeTruthy();
  // The same scale reading before cooking is a different amount of chicken.
  await press("Weighed raw");
  expect(screen.getByLabelText("Food 1 eaten grams").props.value).toBe("180");
  total("216");
  await press("Weighed cooked");
  await type("Food 1 eaten grams", "");
  expect(screen.queryByText(/^In /)).toBeNull();
  await type("Food 1 eaten grams", "180");
  await press("Review meal");
  await press("Add to today");
  const food = (diary.save as jest.Mock).mock.calls[0][0].foods[0];
  expect(food).toMatchObject({ amount: 180, source: { id: "171477" } });
});
test("protein powder goes in by the scoop and its values can be replaced", async () => {
  await setup();
  await add();
  await type("Search foods and dishes", "whey protein powder");
  await fireEvent.press(screen.getByText("Whey protein powder"));
  expect(screen.getByText("In 32 g")).toBeTruthy();
  expect(screen.getByText(/brands.*barcode or label/)).toBeTruthy();
  await press("2 scoops");
  expect(screen.getByText("In 64 g")).toBeTruthy();
  total("248");
  await press("Edit values for Food 1");
  await type("Food 1 Protein", "80");
  expect(screen.getByText("51.2 g")).toBeTruthy();
});
test("a dish is found by another spelling and counted in servings", async () => {
  await setup();
  await add();
  await type("Search foods and dishes", "char siu bao");
  expect(
    screen.getByText("1 bun, 100 g has 273 kcal and 11.2 g protein"),
  ).toBeTruthy();
  await fireEvent.press(screen.getByText("Char siew pau"));
  expect(screen.getByText("In 100 g")).toBeTruthy();
  await press("2 buns");
  expect(screen.getByText("In 200 g")).toBeTruthy();
  total("546");
});
test("a packaged food logged once comes back from its barcode without being a favourite", async () => {
  await setup();
  await add();
  await press("Packaged food");
  await type("Barcode", "001234567890");
  await press("Type label values");
  await type("Food 1 name", "Dark chocolate");
  await type("Food 1 eaten grams", "25");
  await type("Food 1 Energy", "540");
  await press("Review meal");
  await press("Add to today");
  await add();
  await press("Packaged food");
  await type("Barcode", "001234567890");
  await press("Use Dark chocolate");
  expect(screen.getByLabelText("Food 1 Energy").props.value).toBe("540");
  expect(screen.getByLabelText("Food 1 eaten grams").props.value).toBe("25");
});
test("replacing a packaged item does not attach its barcode to another food", async () => {
  const diary = await setup();
  await add();
  await press("Packaged food");
  await type("Barcode", "001234567890");
  await press("Type label values");
  await type("Food 1 name", "Breakfast oats");
  await press("Find a food");
  await type("Search foods and dishes", "rice white");
  await fireEvent.press(screen.getByText("White rice"));
  expect(screen.queryByText("001234567890")).toBeNull();
  await press("Review meal");
  await press("Add to today");
  expect(
    (diary.save as jest.Mock).mock.calls[0][0].foods[0].barcode,
  ).toBeUndefined();
});

test("impossible label mass cannot be confirmed and an unknown price is explicit", async () => {
  const diary = await setup();
  await fill();
  await press("Back to edit");
  await type("Food 1 Protein", "80");
  await press("Review meal");
  expect(screen.queryByText("Add to today")).toBeNull();
  expect(screen.getAllByText(/cannot exceed/).length).toBeGreaterThan(0);
  await type("Food 1 Protein", "12");
  await press("Price unknown");
  await press("Review meal");
  await press("Add to today");
  expect(diary.save).toHaveBeenCalledWith(
    expect.objectContaining({ purchase: undefined }),
  );
});

test("cancelling an edited draft offers resume and discard without confirming", async () => {
  const diary = await setup();
  await fill();
  await press("Cancel");
  await press("Resume draft");
  expect(screen.getByLabelText("Food 1 name").props.value).toBe("A");
  await press("Cancel");
  expect(screen.getByText("A, 60 g")).toBeTruthy();
  await press("Discard draft");
  expect(screen.queryByText("Resume")).toBeNull();
  await press("Undo");
  await press("Resume draft");
  expect(screen.getByLabelText("Food 1 name").props.value).toBe("A");
  await press("Cancel");
  await press("Discard draft");
  expect(diary.save).not.toHaveBeenCalled();
});

test("weekly known subtotals distinguish missing nutrients from an explicit zero", async () => {
  const effective = jest.fn((day: string) => ({
    day,
    limits: {},
    pins: [],
    targets: { protein: 30 },
  }));
  const lookup = jest.fn(() => effective);
  const diary = await setup({
    goals: { effective, lookup, history: () => [], set: jest.fn() },
  });
  const list = jest.spyOn(diary, "list").mockImplementation((day) => {
    const weekday = new Date(day + "T12:00Z").getUTCDay();
    if (![1, 2, 3].includes(weekday)) return [];
    const foods = [
      {
        name: "Beans",
        amount: 100,
        basis: 100,
        values: { protein: weekday === 1 ? 30 : weekday === 2 ? 90 : 0 },
      },
    ];
    const items = preview(day, foods);
    if (weekday === 1)
      items.push(
        ...preview(day, [
          { name: "Soup", amount: 100, basis: 100, values: { energy: 12 } },
        ]),
      );
    return [{ id: day, day, zone: "UTC", createdAt: "", revision: 1, items }];
  });
  await press("Progress");
  await press("Previous week");
  const goalReads = lookup.mock.calls.length;
  const calls = list.mock.calls.length;
  await press("Protein");
  expect(list).toHaveBeenCalledTimes(calls);
  expect(lookup).toHaveBeenCalledTimes(goalReads);
  // Monday has a food without protein, so it counts towards neither figure.
  expect(
    screen.getByText("Protein goal met on 1\u00a0of\u00a02 full\u00a0days"),
  ).toBeTruthy();
  expect(screen.getByLabelText(/partial, known amounts only/)).toBeTruthy();
  expect(
    screen.getByText(
      "From the 2 of 3 days with every value known. 15 g over your goal.",
    ),
  ).toBeTruthy();
  expect(screen.getByText("45 g a day")).toBeTruthy();
});

test("saving a logged favourite leaves the separate unfinished meal recoverable", async () => {
  await setup();
  await fill();
  await press("Add to today");
  await add();
  await type("Food 1 name", "Unfinished rice");
  await press("Cancel");
  await press("Open A");
  await press("Save as favourite");
  await press("Save to library");
  await press("Today");
  await press("Resume draft");
  expect(screen.getByLabelText("Food 1 name").props.value).toBe(
    "Unfinished rice",
  );
});
test("only successful replacement clears a pending edit", async () => {
  const apply = jest.fn().mockImplementationOnce(() => {
    throw Error("full");
  });
  const archive = {
    pick: jest.fn(async () => ({ count: 2, goals: 0, orders: 0, apply })),
    reset: jest.fn(),
    exportFile: jest.fn(),
  };
  await setup({ archive });
  await fill();
  await press("Cancel");
  await press("Settings");
  await press("Backup & restore");
  await press("Restore from JSON");
  await press("Keep current diary");
  await press("Restore from JSON");
  await press("Replace diary");
  expect(screen.getByText(/unfinished meal will be discarded/)).toBeTruthy();
  await press("Replace diary");
  expect(apply).toHaveBeenCalledTimes(2);
  expect(screen.queryByText("Resume")).toBeNull();
});
test("energy alone can block a meal until the label units are corrected", async () => {
  await setup();
  await add();
  await type("Food 1 name", "Snack");
  await type("Food 1 eaten grams", "40");
  await type("Food 1 label grams", "40");
  await type("Food 1 Energy", "4000");
  await press("Review meal");
  expect(screen.queryByText("Add to today")).toBeNull();
  expect(screen.getByRole("alert")).toHaveTextContent(/kJ/);
  await type("Food 1 Energy", "160");
  await press("Review meal");
  expect(screen.getByText("Add to today")).toBeTruthy();
});

test("a preset expands in place, retains other rows and supports ingredient edits", async () => {
  const diary = await setup();
  await add();
  await type("Search foods and dishes", "kaya toast");
  expect(screen.getAllByText(/Kaya 20 g/).length).toBeGreaterThan(0);
  await press("Use Kaya toast (recipe estimate)");
  expect(screen.getByLabelText("Food 3 name").props.value).toBe("Kaya (MyFCD)");
  await type("Food 3 eaten grams", "8");
  await press("Review meal");
  await press("Add to today");
  expect((diary.save as jest.Mock).mock.calls[0][0].foods).toHaveLength(3);
  expect((diary.save as jest.Mock).mock.calls[0][0].foods[2].amount).toBe(8);
});

test("an invalid goal names its field and leaving asks before dropping edits", async () => {
  const set = jest.fn();
  await setup({
    goals: goalStore({}, set),
  });
  await press("Set a goal");
  await type("Energy (kcal)", "abc");
  await type("SGD limit", "12.345");
  await press("Save goals");
  expect(set).not.toHaveBeenCalled();
  expect(screen.getByText("Use a number above 0.")).toBeTruthy();
  expect(screen.getByText("Use an amount like 25.00.")).toBeTruthy();
  await type("Energy (kcal)", "1800");
  expect(screen.queryByText("Use a number above 0.")).toBeNull();
  await press("Cancel");
  await press("Keep editing");
  expect(screen.getByLabelText("Energy (kcal)").props.value).toBe("1800");
  await press("Cancel");
  await press("Discard changes");
  expect(screen.getByText("Today")).toBeTruthy();
  expect(set).not.toHaveBeenCalled();
});

test("a saved or deleted meal can be undone", async () => {
  const diary = await setup();
  await fill();
  await press("Add to today");
  expect(screen.getByText("Meal saved to today")).toBeTruthy();
  await press("Undo");
  expect(screen.getByText("Add your first meal today")).toBeTruthy();
  await fill();
  await press("Add to today");
  const saved = jest.mocked(diary.save).mock.calls.at(-1)![0];
  await press("Open A");
  await press("Delete");
  await press("Delete meal");
  expect(screen.getByText("Add your first meal today")).toBeTruthy();
  const undo = screen.getByRole("button", { name: "Undo" }).props.onClick;
  await act(async () => {
    undo();
    undo();
  });
  expect(screen.getByText("1 meal")).toBeTruthy();
  total("240");
  const restored = jest.mocked(diary.save).mock.calls.at(-1)![0];
  expect(restored).toMatchObject({
    revision: 0,
    createdAt: saved.createdAt,
    purchase: saved.purchase,
    foods: [{ name: "A", amount: 60, basis: 40 }],
  });
  expect(restored.id).not.toBe(saved.id);
});

test("leaving the page retires an earlier undo", async () => {
  await setup();
  await fill();
  await press("Add to today");
  await press("Set a goal");
  await press("Cancel");
  expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
});

test("cancelling an edit returns to the meal it came from", async () => {
  await setup();
  await fill();
  await press("Add to today");
  await press("Open A");
  await press("Edit");
  await type("Food 1 eaten grams", "30");
  await press("Cancel");
  expect(screen.getByRole("button", { name: "Edit price" })).toBeTruthy();
  total("240");
});

test("the food tapped in a meal is the one brought into view", async () => {
  const scrollTo = jest.fn();
  await render(
    <ScrollToContext.Provider value={scrollTo}>
      <Editor
        at={1}
        draft={{
          ...startDraft("2026-07-01", () => "1"),
          inputs: [
            { name: "A", amount: "10", basis: "100", values: {} },
            { name: "B", amount: "20", basis: "100", values: {} },
          ],
        }}
        personal={[]}
        change={jest.fn()}
        today="2026-07-01"
      />
    </ScrollToContext.Provider>,
  );
  await waitFor(() => expect(scrollTo).toHaveBeenCalledTimes(1));
});

test("no button covers the fields of a name or a price", async () => {
  await setup();
  await fill();
  await press("Back to edit");
  await press("Add food");
  await type("Food 2 name", "B");
  await type("Food 2 eaten grams", "100");
  await type("Food 2 Energy", "10");
  await press("Review meal");
  await press("Add to today");
  await press("Open A, B");
  const pinned = () => screen.queryByRole("button", { name: "Log again" });
  for (const open of ["Name this meal", "Edit price"]) {
    expect(pinned()).toBeTruthy();
    await press(open);
    expect(pinned()).toBeNull();
    await press("Cancel");
  }
  expect(pinned()).toBeTruthy();
});

test("the price is saved or left from the bar above the keyboard", async () => {
  const diary = await setup();
  await fill();
  await press("Add to today");
  await press("Open A");
  await press("Edit price");
  // Both stand in the pinned bar, outside the page that scrolls.
  const page = within(screen.getByTestId("page"));
  for (const name of ["Save price", "Cancel"]) {
    expect(screen.getByRole("button", { name })).toBeTruthy();
    expect(page.queryByRole("button", { name })).toBeNull();
  }
  await press("Cancel");
  expect(screen.getByRole("button", { name: "Log again" })).toBeTruthy();
  expect(diary.save).toHaveBeenCalledTimes(1);
});

test("search puts the food itself before dishes made with it", async () => {
  const named = async (query: string) => {
    await render(
      <FoodMatches
        query={query}
        personal={[]}
        choose={jest.fn()}
        expand={jest.fn()}
        none=""
      />,
    );
    const first = within(screen.getAllByRole("button")[0]!);
    return first
      .getAllByText(/./)
      .map(({ props }) => props.children as unknown);
  };
  expect((await named("banana"))[0]).toBe("Banana");
  expect((await named("pisang"))[0]).toBe("Banana");
  expect((await named("egg"))[0]).toBe("Boiled egg");
  // A dish that is called this stays in front of its parts.
  expect((await named("nasi lemak")).slice(0, 2)).toEqual([
    "Nasi lemak",
    "Recipe you can edit",
  ]);
  expect(screen.getByText("One measured sample, Singapore study")).toBeTruthy();
});

test("a saved food is listed first unless its name only holds the word", async () => {
  const food = (name: string) => ({
    name,
    basis: 100,
    amount: 100,
    values: { energy: 50 },
  });
  await render(
    <FoodMatches
      query="apple"
      personal={[food("Pineapple drink"), food("Green apple")]}
      choose={jest.fn()}
      none=""
    />,
  );
  expect(
    screen
      .getAllByRole("button")
      .map((row) => within(row).getAllByText(/./)[0]!.props.children as string),
  ).toEqual(["Green apple", "Apple, peeled", "Pineapple drink"]);
});

test("meals with the same name show their weight, and carbs appear once", async () => {
  const oats = (amount: number): Food[] => [
    {
      name: "Oats",
      basis: 100,
      amount,
      values: { energy: 400, protein: 10, carbs: 60 },
    },
  ];
  await today(oats(50), { pins: ["carbs"] }, [oats(197.5)]);
  expect(screen.getByRole("button", { name: "Open Oats, 50 g" })).toBeTruthy();
  expect(
    screen.getByRole("button", { name: "Open Oats, 197.5 g" }),
  ).toBeTruthy();
  expect(screen.getByText("Carbs")).toBeTruthy();
  expect(screen.queryByText("Carbohydrate")).toBeNull();
});

test("a day with unknown calories is announced as at least", async () => {
  const strip = (extra: Food[]) => (
    <WeekStrip
      day="2026-07-15"
      today="2026-07-15"
      meals={[
        {
          id: "1",
          revision: 1,
          day: "2026-07-15",
          createdAt: "",
          zone: "UTC",
          items: preview("2026-07-15", [
            { name: "A", basis: 100, amount: 100, values: { energy: 2000 } },
            ...extra,
          ]),
        },
      ]}
      mealsOn={() => []}
      goalOn={() => 2000}
      select={jest.fn()}
    />
  );
  await render(strip([]));
  expect(
    screen.getByRole("button", { name: "Wed 15 Jul, 2,000 kcal" }),
  ).toBeTruthy();
  await render(
    strip([{ name: "B", basis: 100, amount: 100, values: { protein: 1 } }]),
  );
  expect(
    screen.getByRole("button", { name: "Wed 15 Jul, at least 2,000 kcal" }),
  ).toBeTruthy();
});

test("clearing everything typed leaves no unfinished meal", async () => {
  await setup();
  await add();
  await type("Food 1 name", "R");
  await type("Food 1 name", "");
  await press("Cancel");
  expect(screen.queryByText("Resume")).toBeNull();
});

test("the camera names an earlier day and can switch back to today", async () => {
  await setup();
  await goTo(-1);
  await add("Take a photo");
  expect(screen.getByText("Saving to yesterday")).toBeTruthy();
  await press("Save to today instead");
  expect(screen.queryByText("Saving to yesterday")).toBeNull();
});

test("the week strip opens a past day and never a future one", async () => {
  const select = jest.fn();
  await render(
    <WeekStrip
      day="2026-07-15"
      today="2026-07-16"
      meals={[]}
      mealsOn={() => []}
      goalOn={() => 2000}
      select={select}
    />,
  );
  expect(
    screen.getByRole("button", { name: "Wed 15 Jul", selected: true }),
  ).toBeTruthy();
  expect(screen.getByRole("button", { name: "Fri 17 Jul" })).toBeDisabled();
  await press("Mon 13 Jul");
  expect(select).toHaveBeenCalledWith("2026-07-13");
});

test("a favourite from an older version never shows or announces its dotted name", async () => {
  const favourite = {
    id: "old",
    version: 1,
    title: "Mee rebus · SG study",
    foods: [
      {
        name: "Mee rebus · SG study",
        basis: 100,
        amount: 50,
        values: { energy: 150 },
      },
    ],
  };
  await setup({
    library: { list: () => [favourite], save: jest.fn(), remove: jest.fn() },
  });
  const plain = () => expect(JSON.stringify(screen.toJSON())).not.toMatch(/·/);
  plain();
  await press("Log again, Mee rebus (SG study)");
  plain();
  await press("Cancel");
  await press("Meals");
  plain();
  expect(screen.getByLabelText("Log again, Mee rebus (SG study)")).toBeTruthy();
  await press("Edit saved meal");
  plain();
  await press("Review meal");
  await press("Name saved meal");
  plain();
  expect(screen.getByLabelText("Order name").props.value).toBe(
    "Mee rebus (SG study)",
  );
});

test("a favourite has no meal date, and leaving it returns to Meals", async () => {
  await setup();
  await press("Meals");
  await press("Create saved meal");
  expect(screen.getByText("New favourite")).toBeTruthy();
  expect(screen.queryByLabelText("Meal date")).toBeNull();
  await type("Food 1 name", "Rice");
  await type("Food 1 eaten grams", "100");
  await type("Food 1 Energy", "130");
  await press("Review meal");
  expect(screen.getByText(/Your diary stays the same/)).toBeTruthy();
  await press("Cancel");
  expect(
    screen.getByRole("button", { name: "Create saved meal" }),
  ).toBeTruthy();
  await press("Today");
  await add();
  expect(screen.getByLabelText("Meal date")).toBeTruthy();
  await press("Cancel");
  expect(screen.getByText("Add your first meal today")).toBeTruthy();
});

test("Meals logs to today while Home shows an earlier day", async () => {
  const diary = await setup();
  await fill();
  await press("Add to today");
  await goTo(-1);
  await press("Meals");
  await press("Log again, A");
  await press("Add to today");
  const [first, second] = (diary.save as jest.Mock).mock.calls;
  expect(second[0].day).toBe(first[0].day);
  await goTo(-1);
  await press("Meals");
  await add("Take a photo");
  expect(screen.queryByText("Save to today instead")).toBeNull();
  await press("Cancel");
  expect(
    screen.getByRole("button", { name: "Create saved meal" }),
  ).toBeTruthy();
});

test("a day opened on Home still takes its own meals", async () => {
  await setup();
  await goTo(-1);
  await add("Take a photo");
  expect(screen.getByText("Save to today instead")).toBeTruthy();
});

test("without a calorie goal the plate invites one", async () => {
  await setup();
  expect(screen.getByText(/to fill this plate/)).toBeTruthy();
  await press("Estimate it for me");
  expect(screen.getByRole("header", { name: "Profile" })).toBeTruthy();
  await press("Cancel");
  await press("Set a goal");
  expect(screen.getByLabelText("Energy (kcal)")).toBeTruthy();
});

test("a known part that already passes the goal fills its bar", async () => {
  jest
    .spyOn(AccessibilityInfo, "isReduceMotionEnabled")
    .mockResolvedValue(true);
  const foods = [{ scaled: { protein: 116.8 } }, { scaled: {} }];
  await render(
    <GoalBars
      values={totals(foods)}
      goals={{
        day: "2026-12-30",
        pins: [],
        limits: {},
        targets: { protein: 90 },
      }}
      sodium={false}
      openSodium={jest.fn()}
    />,
  );
  await act(async () => {});
  expect(screen.getByTestId("goal-bar")).toHaveStyle({ width: "100%" });
  expect(screen.getByText("116.8 g")).toBeTruthy();
  expect(screen.getByText("1 of 2 known")).toBeTruthy();
});

test("focus alone resizes the weight, so Android selects it before a digit", async () => {
  await render(
    <WeightInput
      name="Rice"
      value="100"
      change={jest.fn()}
      tick={10}
      fallback={100}
    />,
  );
  // The field is as wide as a hidden copy of its text.
  const room = () =>
    StyleSheet.flatten(
      screen.getByText("100", { includeHiddenElements: true }).props.style,
    ).paddingRight;
  const field = screen.getByLabelText("Rice grams");
  const before = room();
  await fireEvent(field, "focus");
  expect(room()).toBeGreaterThan(before);
  // Any other alignment keeps swipes on the number from scrolling the page.
  expect(field).toHaveStyle({ textAlign: "left" });
});

test("typing in the food search brings its matches above the keyboard", async () => {
  const scrollTo = jest.fn();
  await render(
    <ScrollToContext.Provider value={scrollTo}>
      <SearchFoods personal={[]} choose={jest.fn()} expand={jest.fn()} />
    </ScrollToContext.Provider>,
  );
  await press("Find a food");
  expect(scrollTo).not.toHaveBeenCalled();
  await type("Search foods and dishes", "chicken");
  await waitFor(() => expect(scrollTo).toHaveBeenCalledTimes(1));
});

test("only typing a dish brings its suggestions above the keyboard", async () => {
  const scrollTo = jest.fn();
  function Search() {
    const [query, setQuery] = useState("laksa");
    return (
      <ScrollToContext.Provider value={scrollTo}>
        <DishSearch
          query={query}
          change={setQuery}
          select={jest.fn()}
          orders={[]}
          replaceScan
        />
      </ScrollToContext.Provider>
    );
  }
  await render(<Search />);
  await act(
    () => new Promise<void>((done) => requestAnimationFrame(() => done())),
  );
  expect(scrollTo).not.toHaveBeenCalled();
  await type("Change dish", "nasi lemak");
  await waitFor(() => expect(scrollTo).toHaveBeenCalledTimes(1));
});

test("focus alone resizes a number field, but not a text field", async () => {
  await render(
    <>
      <Field numeric title="Calories" value="2000" change={jest.fn()} />
      <Field title="Name" value="Rice" change={jest.fn()} />
    </>,
  );
  const margin = (label: string) =>
    StyleSheet.flatten(screen.getByLabelText(label).props.style).marginRight;
  await fireEvent(screen.getByLabelText("Calories"), "focus");
  await fireEvent(screen.getByLabelText("Name"), "focus");
  expect(margin("Calories")).toBe(1);
  expect(margin("Name")).toBeUndefined();
  await fireEvent(screen.getByLabelText("Calories"), "blur");
  expect(margin("Calories")).toBeUndefined();
});

test("a new meal is priced in the currency of the budget", async () => {
  await setup({ goals: goalStore({ limits: { MYR: 2500 } }) });
  await add();
  expect(screen.getByLabelText("Meal price in MYR")).toBeTruthy();
});

test.each([
  ["Asia/Kuala_Lumpur", "MYR"],
  ["Asia/Singapore", "SGD"],
])(
  "without a budget a first meal in %s is priced in %s",
  async (zone, money) => {
    const options = Intl.DateTimeFormat().resolvedOptions();
    const here = jest
      .spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions")
      .mockReturnValue({ ...options, timeZone: zone });
    try {
      await setup();
      await add();
      expect(screen.getByLabelText("Meal price in " + money)).toBeTruthy();
    } finally {
      here.mockRestore();
    }
  },
);

test("a recipe from the food search is found again by its dish and ingredients", async () => {
  await setup();
  await add();
  await type("Search foods and dishes", "laksa");
  await press("Use Laksa (recipe estimate)");
  expect(screen.getByLabelText("Meal name").props.value).toBe("Laksa");
  await press("Review meal");
  expect(screen.getByText("Laksa")).toBeTruthy();
  expect(screen.getByText(/recipe estimate$/)).toBeTruthy();
  await press("Add to today");
  await press("Meals");
  for (const word of ["laksa", "prawns"]) {
    await type("Find a saved meal", word);
    expect(screen.getByText("Laksa")).toBeTruthy();
    expect(screen.getByText(/recipe estimate, 577 g/)).toBeTruthy();
  }
  await press("Log again, Laksa");
  await press("Add to today");
  await press("Meals");
  await type("Find a saved meal", "laksa");
  expect(screen.getByText("Laksa")).toBeTruthy();
});

test("a price is corrected from the meal without opening its foods", async () => {
  // Without a budget the currency would follow the computer's time zone.
  const diary = await setup({ goals: goalStore({ limits: { SGD: 2000 } }) });
  await fill();
  await press("Add to today");
  await press("Open A");
  await press("Edit price");
  await type("Meal price in SGD", "6.8x");
  // The button ignores a double tap on the one it replaced.
  await act(() => new Promise((done) => setTimeout(done, 500)));
  await press("Save price");
  expect(screen.getByRole("alert")).toBeTruthy();
  expect(diary.save).toHaveBeenCalledTimes(1);
  await type("Meal price in SGD", "6.80");
  await press("Save price");
  expect(screen.getByText("S$6.80")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Edit price" })).toBeTruthy();
  const [first, second] = (diary.save as jest.Mock).mock.calls.map(([c]) => c);
  expect(second.foods).toEqual(first.foods);
  expect(second).toMatchObject({
    id: first.id,
    revision: 1,
    purchase: { kind: "paid", cents: 680, currency: "SGD" },
  });
});

test("Progress keeps the past days apart from today", async () => {
  const eaten: Record<string, Food["values"][]> = {
    "2026-12-30": [{ protein: 10 }, { energy: 200 }],
    "2026-12-31": [{ protein: 95.8 }],
  };
  await render(
    <WeekView
      goals={goalStore()}
      diary={{
        list: (day) =>
          (eaten[day] ?? []).map((values, i) => ({
            id: day + i,
            day,
            zone: "UTC",
            createdAt: "",
            revision: 1,
            items: preview(day, [
              { name: "Food", basis: 100, amount: 100, values },
            ]),
          })),
        save: jest.fn(),
        remove: jest.fn(),
      }}
      date="2026-12-31"
      today="2026-12-31"
      open={jest.fn()}
    />,
  );
  await press("Protein");
  expect(screen.getByText("Average of past days")).toBeTruthy();
  expect(screen.getByText(/^At least 10 g/)).toBeTruthy();
  expect(screen.getByText("Today so far")).toBeTruthy();
  expect(screen.getAllByText("95.8 g").length).toBeGreaterThan(0);
  expect(screen.getByText("What I ate today")).toBeTruthy();
  await press("Previous week");
  expect(screen.queryByText("Average of past days")).toBeNull();
});

test("an older meal gets a name without a change to its foods", async () => {
  const diary = await setup();
  await add();
  await type("Food 1 name", "Rice noodles");
  await type("Food 1 eaten grams", "200");
  await type("Food 1 Energy", "110");
  await press("Add food");
  await type("Food 2 name", "Coconut milk");
  await type("Food 2 eaten grams", "80");
  await type("Food 2 Energy", "200");
  await press("Review meal");
  await press("Add to today");
  await press("Open Rice noodles, Coconut milk");
  await press("Name this meal");
  expect(screen.getByRole("button", { name: "Save name" })).toBeDisabled();
  await type("Meal name", " Laksa ");
  await press("Save name");
  expect(screen.getByText("Laksa")).toBeTruthy();
  expect(screen.queryByText("Name this meal")).toBeNull();
  const [first, second] = (diary.save as jest.Mock).mock.calls.map(([c]) => c);
  expect(second.foods).toEqual(first.foods);
  expect(second).toMatchObject({ id: first.id, caption: "Laksa" });
  await press("Back");
  expect(screen.getByRole("button", { name: "Open Laksa" })).toBeTruthy();
});

describe("meals of the day", () => {
  beforeEach(() => {
    jest.useFakeTimers({ doNotFake: ["queueMicrotask", "nextTick"] });
    jest.setSystemTime(new Date(2026, 6, 2, 12, 30));
  });
  afterEach(() => jest.useRealTimers());
  const food = async (name: string) => {
    await type("Food 1 name", name);
    await type("Food 1 eaten grams", "100");
    await type("Food 1 Energy", "200");
  };
  const chosen = (kind: string) =>
    expect(
      screen.getByRole("button", { name: "Meal, " + kind }),
    ).toBeSelected();
  const last = (diary: Diary) =>
    (diary.save as jest.Mock).mock.calls.at(-1)![0];

  test("the main meals say when they are not recorded, and the rest stay away", async () => {
    const diary = await setup();
    for (const kind of ["Breakfast", "Lunch", "Dinner"])
      expect(
        screen.getByRole("button", { name: kind + ", not recorded" }),
      ).toBeTruthy();
    for (const kind of ["Supper", "Snacks", "Other"])
      expect(screen.queryByText(kind)).toBeNull();
    await press("Dinner, not recorded");
    expect(screen.getByText("Add dinner")).toBeTruthy();
    await press("Search or type");
    chosen("Dinner");
    await food("Satay");
    await press("Review meal");
    expect(screen.getByText(/This goes to today, dinner\./)).toBeTruthy();
    await press("Add to today");
    expect(last(diary).kind).toBe("dinner");
    expect(screen.queryByLabelText("Dinner, not recorded")).toBeNull();
    expect(screen.getByLabelText("Lunch, not recorded")).toBeTruthy();
  });

  test("a closed Add menu forgets which meal was asked for", async () => {
    const diary = await setup();
    await press("Dinner, not recorded");
    await press("Close");
    await add();
    chosen("Lunch");
    await food("Rice");
    await press("Review meal");
    await press("Add to today");
    expect(last(diary).kind).toBe("lunch");
  });

  test("one tap moves a saved meal, and editing keeps the choice", async () => {
    const diary = await setup();
    await add();
    await food("Rice");
    await press("Review meal");
    await press("Add to today");
    await press("Open Rice");
    await press("Meal, Snack");
    expect(last(diary)).toMatchObject({ kind: "snack", revision: 1 });
    chosen("Snack");
    await press("Edit");
    await type("Food 1 eaten grams", "50");
    await press("Review meal");
    await press("Save changes");
    expect(last(diary).kind).toBe("snack");
    expect(screen.getByText("Snacks")).toBeTruthy();
    expect(screen.getByLabelText("Lunch, not recorded")).toBeTruthy();
  });

  test("a meal for an earlier day gets no guess", async () => {
    const diary = await setup();
    await add();
    await press("Yesterday");
    for (const kind of ["Breakfast", "Lunch", "Dinner", "Other"])
      expect(
        screen.getByRole("button", { name: "Meal, " + kind }),
      ).not.toBeSelected();
    await food("Rice");
    await press("Review meal");
    await press("Add to yesterday");
    expect(last(diary).kind).toBeUndefined();
    expect(screen.getByText("Other")).toBeTruthy();
  });
});

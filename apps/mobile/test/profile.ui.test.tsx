import { fireEvent, render, screen } from "@testing-library/react-native";
import type { Goals, Profile, Values } from "@diary/core";
import type { Book } from "../src/book";
import type { Diary } from "../src/features/diary/model";
import { AppShell } from "../src/shell/AppShell";
import { goalStore } from "./goalStore";

const press = async (name: string) =>
  fireEvent.press(screen.getByRole("button", { name }));
const choose = async (name: string) =>
  fireEvent.press(screen.getByRole("radio", { name }));
const type = async (label: string, value: string) =>
  fireEvent.changeText(screen.getByLabelText(label), value);
const year = new Date().getFullYear();

async function setup(current: Values = {}, profile?: Profile) {
  const diary: Diary = { list: () => [], save: jest.fn(), remove: jest.fn() };
  let stored = profile;
  const set = jest.fn<void, [Goals]>();
  const save = jest.fn((next: Profile) => {
    stored = next;
  });
  const book: Book = {
    diary,
    library: { list: () => [], save: jest.fn(), remove: jest.fn() },
    goals: {
      ...goalStore(() => ({ targets: current }), set),
      history: () =>
        Object.keys(current).length
          ? [{ day: "2026-01-01", pins: [], limits: {}, targets: current }]
          : [],
    },
    profile: {
      read: () => stored,
      save,
      remove: () => {
        stored = undefined;
      },
    },
    archive: { pick: jest.fn(), exportFile: jest.fn(), reset: jest.fn() },
  };
  await render(
    <AppShell
      version="test"
      book={book}
      diary={diary}
      onReset={jest.fn()}
      uuid={() => "id"}
    />,
  );
  return { set, save, stored: () => stored };
}
async function fillIn() {
  await type("Year of birth", String(year - 30));
  await type("Height (cm)", "170");
  await type("Weight (kg)", "65");
  await choose("Male");
  await choose("Moderately active");
  await choose("Stay at this weight");
}
const me: Profile = {
  birthYear: year - 30,
  heightCm: 170,
  weightKg: 65,
  sex: "male",
  activity: "moderate",
  aim: "maintain",
  care: false,
};
const energy = () => screen.getByLabelText("Energy (kcal)").props.value;

test("someone without goals goes from Home to reviewed estimates", async () => {
  const { set, save } = await setup();
  await press("Estimate it for me");
  await press("Save profile");
  expect(save).not.toHaveBeenCalled();
  expect(screen.getByText("Check the highlighted details.")).toBeTruthy();
  await fillIn();
  expect(screen.getByText("About 2,500 kcal")).toBeTruthy();
  await press("Save and use for my goals");
  expect(save).toHaveBeenCalledWith(me);
  expect(set).not.toHaveBeenCalled();
  expect(energy()).toBe("2500");
  // Filled values count as unsaved work.
  await press("Cancel");
  expect(screen.getByText("Leave without saving your goals?")).toBeTruthy();
  await press("Keep editing");
  await type("Energy (kcal)", "2300");
  await press("Save goals");
  expect(set.mock.calls[0]![0].targets).toMatchObject({
    energy: 2300,
    protein: 50,
  });
  expect(set.mock.calls[0]![0].targets.sugar).toBeUndefined();
});

test("existing goals only change after an explicit choice", async () => {
  const { set } = await setup({ energy: 2100, sugar: 40 }, me);
  await press("Settings");
  await press("Profile");
  expect(screen.getByText("Your goal is 2,100 kcal")).toBeTruthy();
  await press("Use for my goals");
  expect(energy()).toBe("2100");
  await press("Fill empty goals only");
  expect(energy()).toBe("2100");
  expect(screen.getByLabelText("Protein (g)").props.value).toBe("50");
  expect(set).not.toHaveBeenCalled();
  await press("Save goals");
  expect(set.mock.calls[0]![0].targets).toMatchObject({
    energy: 2100,
    protein: 50,
    sugar: 40,
  });
});

test("replacing goals with estimates still waits for Save goals", async () => {
  const { set } = await setup({ energy: 2100 }, me);
  await press("Edit goals");
  await press("Estimate from your profile");
  await press("Replace with estimates");
  expect(energy()).toBe("2500");
  expect(set).not.toHaveBeenCalled();
});

test("conditions the formulas don't fit get no numbers but can be saved", async () => {
  const { stored } = await setup({}, me);
  await press("Settings");
  await press("Profile");
  await fireEvent.press(
    screen.getByRole("switch", { name: "One of these applies to me" }),
  );
  expect(screen.getByText("No estimate for you")).toBeTruthy();
  expect(screen.queryByText(/About 2,500/)).toBeNull();
  expect(screen.queryByRole("button", { name: /for my goals/ })).toBeNull();
  await press("Save profile");
  expect(stored()?.care).toBe(true);
  expect(screen.getByText("Profile saved")).toBeTruthy();
  await press("Daily goals");
  expect(screen.queryByText("Estimate from your profile")).toBeNull();
});

test("details can be deleted and unsaved edits ask first", async () => {
  const { stored, save } = await setup({}, me);
  await press("Settings");
  await press("Profile");
  await type("Weight (kg)", "66");
  await press("Cancel");
  expect(screen.getByText("Leave without saving your profile?")).toBeTruthy();
  await press("Discard changes");
  expect(save).not.toHaveBeenCalled();
  await press("Profile");
  await press("Delete my details");
  await press("Delete profile");
  expect(stored()).toBeUndefined();
  expect(screen.getByRole("header", { name: "Settings" })).toBeTruthy();
});

test("removing every goal is saved as a clear, even with a cash limit", async () => {
  const { set } = await setup({ energy: 2100 });
  await press("Settings");
  await press("Daily goals");
  await type("SGD limit", "18.00");
  await press("Save goals");
  expect(set.mock.calls[0]![0].cleared).toBeUndefined();
  await press("Daily goals");
  await type("SGD limit", "18.00");
  await type("Energy (kcal)", "");
  await press("Save goals");
  expect(set.mock.calls[1]![0]).toMatchObject({ targets: {}, cleared: true });
});

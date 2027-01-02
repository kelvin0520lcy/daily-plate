import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { AppState, type AppStateStatus } from "react-native";
import { goalsOn, type Goals, type Profile, type Values } from "@diary/core";
import type { Book } from "../src/book";
import type { Diary } from "../src/features/diary/model";
import { GoalEditor } from "../src/features/goals/GoalEditor";
import { AppShell } from "../src/shell/AppShell";
import { goalStore } from "./goalStore";
import { personStore } from "./personStore";

const press = async (name: string) =>
  fireEvent.press(screen.getByRole("button", { name }));
const choose = async (name: string) =>
  fireEvent.press(screen.getByRole("radio", { name }));
const type = async (label: string, value: string) =>
  fireEvent.changeText(screen.getByLabelText(label), value);
const year = new Date().getFullYear();

async function setup(
  current: Values = {},
  profile?: Profile,
  person = personStore(),
) {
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
    person,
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
  await press("Save details");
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
  await press("Edit details");
  await fireEvent.press(
    screen.getByRole("switch", { name: "One of these applies to me" }),
  );
  expect(screen.getByText("No estimate for you")).toBeTruthy();
  expect(screen.queryByText(/About 2,500/)).toBeNull();
  expect(screen.queryByRole("button", { name: /for my goals/ })).toBeNull();
  await press("Save details");
  expect(stored()?.care).toBe(true);
  expect(screen.getByText("Details saved")).toBeTruthy();
  expect(screen.getByText("No estimate for you")).toBeTruthy();
  await press("Back");
  await press("Daily goals");
  expect(screen.queryByText("Estimate from your profile")).toBeNull();
});

test("details can be deleted and unsaved edits ask first", async () => {
  const { stored, save } = await setup({}, me);
  await press("Settings");
  await press("Profile");
  await press("Edit details");
  await type("Weight (kg)", "66");
  await press("Cancel");
  expect(screen.getByText("Leave without saving your details?")).toBeTruthy();
  await press("Discard changes");
  expect(save).not.toHaveBeenCalled();
  await press("Edit details");
  await press("Delete body details");
  await press("Delete body details");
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

test("another start date shows its own goals, or says they will be replaced", async () => {
  const saved: Goals[] = [
    { day: "2026-06-01", targets: { energy: 2100 }, limits: {}, pins: [] },
    {
      day: "2026-06-20",
      targets: { energy: 1700 },
      limits: { SGD: 1800 },
      pins: [],
    },
  ];
  const set = jest.fn();
  await render(
    <GoalEditor
      initial="2026-06-15"
      today="2026-06-15"
      targets={{
        effective: (day) => goalsOn(day, saved),
        lookup: () => (day) => goalsOn(day, saved),
        history: () => saved,
        set,
      }}
      done={jest.fn()}
    />,
  );
  const pick = async (day: string) => {
    await press("Effective date");
    await press(day);
  };
  expect(energy()).toBe("2100");
  await pick("Sat 20 Jun");
  expect(energy()).toBe("1700");
  expect(screen.getByLabelText("SGD limit").props.value).toBe("18.00");
  expect(screen.queryByText(/Saving replaces/)).toBeNull();
  await pick("Thu 18 Jun");
  expect(energy()).toBe("2100");
  await type("Energy (kcal)", "1900");
  await pick("Sat 20 Jun");
  expect(energy()).toBe("1900");
  expect(
    screen.getByText(
      "Saving replaces the goals you already set from Sat 20 Jun.",
    ),
  ).toBeTruthy();
  await press("Save goals");
  expect(set).toHaveBeenCalledWith(
    expect.objectContaining({ day: "2026-06-20", targets: { energy: 1900 } }),
  );
});

test("a name can be saved, changed and removed on its own", async () => {
  const person = personStore();
  const { save } = await setup({}, me, person);
  await press("Settings");
  await press("Profile");
  await press("Add name");
  expect(screen.queryByLabelText("Weight (kg)")).toBeNull();
  await type("What should we call you?", " Kelvin ");
  await press("Cancel");
  expect(screen.getByText("Leave without saving your name?")).toBeTruthy();
  await press("Keep editing");
  await press("Save name");
  expect(person.name()).toBe("Kelvin");
  expect(screen.getByText("Name saved")).toBeTruthy();
  await press("Edit name");
  await press("Remove name");
  expect(person.name()).toBeUndefined();
  expect(screen.getByText("No name yet")).toBeTruthy();
  expect(save).not.toHaveBeenCalled();
});

test("a name that is too long is explained, not cut", async () => {
  const person = personStore();
  await setup({}, undefined, person);
  await press("Settings");
  await press("Profile");
  await press("Add name");
  const long = "Alexandria Catherine Montgomery";
  await type("What should we call you?", long);
  expect(screen.getByLabelText("What should we call you?").props.value).toBe(
    long,
  );
  expect(
    screen.getByText("That is 31 characters. Shorten it to 30."),
  ).toBeTruthy();
  await press("Save name");
  expect(person.name()).toBeUndefined();
  await type("What should we call you?", "Alexandria C. Montgomery");
  expect(screen.getByText("24 of 30 characters")).toBeTruthy();
  await press("Save name");
  expect(person.name()).toBe("Alexandria C. Montgomery");
});

test("a name that can't be saved says so and stays on the page", async () => {
  const person = personStore("Kel");
  person.rename = () => {
    throw Error("full");
  };
  await setup({}, me, person);
  await press("Settings");
  await press("Profile");
  await press("Edit name");
  await type("What should we call you?", "Kelvin");
  await press("Save name");
  expect(screen.getByText(/Couldn\u2019t save your name/)).toBeTruthy();
  expect(screen.getByLabelText("What should we call you?").props.value).toBe(
    "Kelvin",
  );
});

test("deleting the details keeps the name", async () => {
  const person = personStore("Kelvin");
  const { stored } = await setup({}, me, person);
  await press("Settings");
  await press("Profile");
  await press("Edit details");
  await press("Delete body details");
  await press("Delete body details");
  expect(stored()).toBeUndefined();
  expect(person.name()).toBe("Kelvin");
  expect(screen.getByText("Body details deleted")).toBeTruthy();
});

describe("the greeting on Today", () => {
  let appState: ((state: AppStateStatus) => void)[];
  const at = (day: number, hour: number) =>
    jest.setSystemTime(new Date(2027, 0, day, hour));
  const move = (state: AppStateStatus) =>
    act(async () => appState.forEach((answer) => answer(state)));
  beforeEach(() => {
    appState = [];
    jest.useFakeTimers({ doNotFake: ["queueMicrotask", "nextTick"] });
    jest.spyOn(AppState, "addEventListener").mockImplementation((_, answer) => {
      appState.push(answer);
      return {
        remove: () => {
          appState = appState.filter((one) => one !== answer);
        },
      };
    });
  });
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  test("comes once a day and ends when Today is left", async () => {
    at(1, 8);
    await setup({}, undefined, personStore("Kelvin", ""));
    expect(screen.getByText("Good morning, Kelvin")).toBeTruthy();
    expect(screen.getByText("Friday, 1 Jan")).toBeTruthy();
    await press("Settings");
    await press("Back");
    expect(screen.queryByText(/Kelvin/)).toBeNull();
    expect(screen.getByText("Friday")).toBeTruthy();
    at(2, 13);
    await move("background");
    await move("active");
    expect(screen.getByText("Good afternoon, Kelvin")).toBeTruthy();
    await move("background");
    await move("active");
    expect(screen.queryByText(/Kelvin/)).toBeNull();
  });

  test("a late night doesn't use up the next morning", async () => {
    at(2, 1);
    await setup({}, undefined, personStore("Kelvin", "2026-12-31"));
    expect(screen.getByText("Hi, Kelvin")).toBeTruthy();
    at(2, 7);
    await move("background");
    await move("active");
    expect(screen.getByText("Good morning, Kelvin")).toBeTruthy();
  });

  test("greets a name saved after the day's greeting has passed", async () => {
    at(1, 20);
    await setup({}, undefined, personStore(undefined, ""));
    expect(screen.getByText("Good evening")).toBeTruthy();
    await press("Settings");
    await press("Profile");
    await press("Add name");
    await type("What should we call you?", "Kelvin");
    await press("Save name");
    await press("Back");
    await press("Back");
    expect(screen.getByText("Good evening, Kelvin")).toBeTruthy();
  });

  test("works without a name", async () => {
    at(1, 18);
    await setup({}, undefined, personStore(undefined, ""));
    expect(screen.getByText("Good evening")).toBeTruthy();
  });
});

test("the profile can be read without editing it", async () => {
  await setup({}, me, personStore("Kelvin"));
  await press("Settings");
  // Settings can be open on a shared phone, so it has no body details.
  expect(screen.getByText("View profile")).toBeTruthy();
  expect(screen.queryByText(/65 kg/)).toBeNull();
  await press("Profile");
  expect(screen.getByText("Kelvin")).toBeTruthy();
  expect(screen.getByText("Moderately active")).toBeTruthy();
  expect(screen.getByText("About 2,500 kcal")).toBeTruthy();
  expect(screen.queryByLabelText("Weight (kg)")).toBeNull();
  await press("Edit details");
  await type("Weight (kg)", "66");
  await press("Save details");
  expect(screen.getByText("66 kg")).toBeTruthy();
  await press("Back");
  expect(screen.getByRole("header", { name: "Settings" })).toBeTruthy();
});

test("the keyboard's tick saves the name, but not one that is too long", async () => {
  const person = personStore();
  await setup({}, undefined, person);
  await press("Settings");
  await press("Profile");
  await press("Add name");
  const field = () => screen.getByLabelText("What should we call you?");
  await type("What should we call you?", "Alexandria Catherine Montgomery");
  await fireEvent(field(), "submitEditing");
  expect(person.name()).toBeUndefined();
  expect(screen.getByText(/Shorten it to 30/)).toBeTruthy();
  await type("What should we call you?", "Kelvin");
  await fireEvent(field(), "submitEditing");
  expect(person.name()).toBe("Kelvin");
  expect(screen.getByText("Name saved")).toBeTruthy();
});

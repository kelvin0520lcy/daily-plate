import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { AppState } from "react-native";
import { example, type Result } from "@diary/contracts";
import type { Book } from "../src/book";
import type { Camera, Login } from "../src/features/capture";
import { type Diary, preview } from "../src/features/diary/model";
import { AppShell } from "../src/shell/AppShell";
import { goalStore } from "./goalStore";
import { personStore } from "./personStore";
import { Action } from "../src/ui/controls";

const press = async (name: string) =>
  fireEvent.press(screen.getByRole("button", { name }));
const type = async (label: string, value: string) =>
  fireEvent.changeText(screen.getByLabelText(label), value);
const camera: Camera = ({ photo }) => (
  <Action
    title="Test shot"
    // Returns nothing, or the press would wait for the whole scan.
    onPress={() => {
      photo?.("AAAA");
    }}
  />
);

/** A phone whose encrypted file outlives the app. */
function phone(scan: () => Promise<Result>) {
  let row: { text: string; until: number } | undefined;
  let n = 0;
  const save = jest.fn();
  const login = Object.assign(async () => scan, {
    resume: () => scan,
  }) as unknown as Login;
  const listeners = new Set<(state: string) => void>();
  jest.spyOn(AppState, "addEventListener").mockImplementation((_, listen) => {
    listeners.add(listen as (state: string) => void);
    return {
      remove: () => listeners.delete(listen as (state: string) => void),
    } as ReturnType<typeof AppState.addEventListener>;
  });
  const go = (state: "active" | "background") =>
    act(async () => {
      AppState.currentState = state;
      for (const listen of [...listeners]) listen(state);
    });
  async function start() {
    AppState.currentState = "active";
    const diary: Diary = {
      unfinished: {
        read: () => row,
        write: (text, until) => (row = { text, until }),
        clear: () => (row = undefined),
      },
      list: () => [],
      save: (command) => {
        preview(command.day, command.foods);
        save(command);
      },
      remove: jest.fn(),
    };
    const book: Book = {
      diary,
      library: { list: () => [], save: jest.fn(), remove: jest.fn() },
      goals: goalStore(),
      person: personStore(),
      profile: { read: () => undefined, save: jest.fn(), remove: jest.fn() },
      archive: { pick: jest.fn(), exportFile: jest.fn(), reset: jest.fn() },
    };
    const view = await render(
      <AppShell
        version="test"
        book={book}
        diary={diary}
        camera={camera}
        vision={{ thumbnail: async () => "/9j/AAAA" }}
        login={login}
        onReset={jest.fn()}
        uuid={() => "id" + ++n}
      />,
    );
    return { close: () => view.unmount() };
  }
  return { go, start, save, stored: () => row };
}
const before = AppState.currentState;
afterEach(() => {
  AppState.currentState = before;
  jest.restoreAllMocks();
});
async function shoot() {
  await press("Add meal");
  await press("Take a photo");
  await press("Test shot");
}

test("a scan finishes while another app is open, and its changes survive a restart", async () => {
  let answer = (_: Result) => {};
  const scan = jest.fn(
    () => new Promise<Result>((resolve) => (answer = resolve)),
  );
  const device = phone(scan);
  const first = await device.start();
  await shoot();
  await device.go("background");
  expect(screen.getByText("Checking your meal")).toBeTruthy();
  await act(async () => answer(example("plate")));
  await device.go("active");
  await screen.findByText("Estimated by GPT");
  await press("Half plate");
  await press("Price");
  await type("Meal price", "5.50");
  await device.go("background");
  await first.close();

  await device.start();
  await press("Resume draft");
  await screen.findByText("Estimated by GPT");
  expect(scan).toHaveBeenCalledTimes(1);
  await press("Add to today");
  const command = device.save.mock.calls[0][0];
  expect(command.foods.map((f: { amount: number }) => f.amount)).toEqual([
    90, 50,
  ]);
  expect(command.purchase.cents).toBe(550);
  expect(device.stored()).toBeUndefined();
  expect(screen.queryByText("Resume")).toBeNull();
});

test("the oil and gravy choice and the currency survive a restart", async () => {
  const curry: Result = {
    version: 1,
    mode: "plate",
    items: [
      {
        name: "house curry",
        grams: 200,
        kcalPer100: 150,
        proteinPer100: 8,
        fatPer100: 10,
        sodiumMgPer100: 400,
        preparation: "simmered",
        alternative: null,
        confidence: "medium",
      },
    ],
  };
  const device = phone(async () => curry);
  const first = await device.start();
  await shoot();
  await screen.findByText("Estimated by GPT");
  await press("Gravy, Extra");
  await press("Price");
  await press("RM");
  await type("Meal price", "9");
  await device.go("background");
  await first.close();

  await device.start();
  await press("Resume draft");
  await screen.findByText("Estimated by GPT");
  expect(
    screen.getByRole("button", { name: "Gravy, Extra" }).props
      .accessibilityState,
  ).toMatchObject({ selected: true });
  // Going back to less still starts from the usual food, not the extra one.
  await press("Gravy, Less");
  await press("Add to today");
  const command = device.save.mock.calls[0][0];
  expect(command.foods[0].values).toMatchObject({ fat: 7.5, sodium: 300 });
  expect(command.purchase).toMatchObject({ cents: 900, currency: "MYR" });
});

test("a result that arrives after leaving is stored too", async () => {
  let answer = (_: Result) => {};
  const scan = jest.fn(
    () => new Promise<Result>((resolve) => (answer = resolve)),
  );
  const device = phone(scan);
  const first = await device.start();
  await shoot();
  await device.go("background");
  await act(async () => answer(example("plate")));
  await first.close();
  await device.start();
  await press("Resume draft");
  await screen.findByText("Estimated by GPT");
  expect(scan).toHaveBeenCalledTimes(1);
});

test("a scan cut off by a restart keeps its photo and waits to be sent again", async () => {
  const scan = jest
    .fn<Promise<Result>, []>()
    .mockImplementationOnce(() => new Promise(() => {}))
    .mockResolvedValue(example("plate"));
  const device = phone(scan);
  const first = await device.start();
  await shoot();
  await device.go("background");
  await first.close();
  await device.start();
  await press("Resume draft");
  expect(screen.getByText(/The app closed before it was done/)).toBeTruthy();
  expect(scan).toHaveBeenCalledTimes(1);
  await press("Try again");
  await screen.findByText("Estimated by GPT");
  expect(scan).toHaveBeenCalledTimes(2);
});

test("a typed meal survives a restart, and a discarded photo does not", async () => {
  const device = phone(async () => example("plate"));
  let app = await device.start();
  await press("Add meal");
  await press("Search or type");
  await type("Food 1 name", "Kaya toast");
  await device.go("background");
  await app.close();
  app = await device.start();
  await press("Resume draft");
  expect(screen.getByLabelText("Food 1 name").props.value).toBe("Kaya toast");
  await press("Cancel");
  await press("Discard draft");
  expect(device.stored()).toBeUndefined();
  // The phone may kill the app before it is ever left.
  await press("Undo");
  expect(device.stored()?.text).toContain("Kaya toast");
  await press("Discard draft");
  expect(device.stored()).toBeUndefined();
  await shoot();
  await screen.findByText("Estimated by GPT");
  await device.go("background");
  await device.go("active");
  await press("Cancel");
  await press("Discard meal");
  expect(device.stored()).toBeUndefined();
  await app.close();
  await device.start();
  expect(screen.queryByText("Resume")).toBeNull();
});

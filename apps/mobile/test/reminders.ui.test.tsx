import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { AppState } from "react-native";
import { localDay } from "@diary/core";
import type { Book } from "../src/book";
import { type Diary, type Meal, preview } from "../src/features/diary/model";
import {
  noReminders,
  type Plan,
  planInWords,
  readPlan,
  type Reminders,
} from "../src/features/reminders/model";
import { AppShell } from "../src/shell/AppShell";
import { goalStore } from "./goalStore";

const press = async (name: string | RegExp) =>
  fireEvent.press(screen.getByRole("button", { name }));
const clock = (minute: number) =>
  Math.floor(minute / 60) + ":" + String(minute % 60).padStart(2, "0");

/** A phone that keeps the plan and lets a test tap a reminder. */
function phone({ allowed = true, grants = true, plan = noReminders } = {}) {
  let saved: Plan = plan;
  let tapped = false;
  let answer: (() => void) | undefined;
  const reminders = {
    read: () => saved,
    save: jest.fn((next: Plan) => {
      saved = next;
    }),
    allowed: jest.fn(() => allowed),
    allow: jest.fn(async () => (allowed = grants)),
    openPhoneSettings: jest.fn(),
    pickTime: jest.fn(async (): Promise<number | null> => 13 * 60),
    clock,
    logged: jest.fn(),
    takeTap: () => {
      const taken = tapped;
      tapped = false;
      return taken;
    },
    onTap: (next: () => void) => {
      answer = next;
      return () => {
        answer = undefined;
      };
    },
  } satisfies Reminders;
  return {
    reminders,
    saved: () => saved,
    permit: () => {
      allowed = true;
    },
    tap: () => {
      tapped = true;
      return act(async () => answer?.());
    },
  };
}

async function open(reminders?: Reminders) {
  const rows = new Map<string, Meal>();
  let n = 0;
  const diary: Diary = {
    list: (day) => [...rows.values()].filter((m) => m.day === day),
    save: ({ operation: _, foods, ...meal }) => {
      rows.set(meal.id, {
        ...meal,
        revision: meal.revision + 1,
        items: preview(meal.day, foods),
      });
    },
    remove: (_, id) => {
      rows.delete(id);
    },
  };
  const book: Book = {
    diary,
    library: { list: () => [], save: jest.fn(), remove: jest.fn() },
    goals: goalStore({}),
    profile: { read: () => undefined, save: jest.fn(), remove: jest.fn() },
    archive: { pick: jest.fn(), exportFile: jest.fn(), reset: jest.fn() },
  };
  await render(
    <AppShell
      version="1"
      book={book}
      diary={diary}
      reminders={reminders}
      onReset={jest.fn()}
      uuid={() => String(++n)}
    />,
  );
}
async function settings() {
  await press("Settings");
  await press("Meal reminders");
}
const lunch = () => screen.getByRole("switch", { name: "Lunch reminder" });

test("reminders are off until one is turned on, and only then ask permission", async () => {
  const { reminders, saved } = phone({ allowed: false });
  await open(reminders);
  await press("Settings");
  expect(screen.getByText("Off")).toBeTruthy();
  await press("Meal reminders");
  expect(reminders.allow).not.toHaveBeenCalled();
  expect(lunch().props.accessibilityState).toEqual({ checked: false });

  await fireEvent.press(lunch());
  expect(reminders.allow).toHaveBeenCalledTimes(1);
  expect(saved().lunch).toEqual({ on: true, minute: 750 });
  expect(saved().dinner.on).toBe(false);
  expect(screen.queryByRole("alert")).toBeNull();
  await press("Back");
  expect(screen.getByText("Lunch 12:30")).toBeTruthy();
});

test("choosing a time turns that reminder on, and backing out changes nothing", async () => {
  const { reminders, saved } = phone();
  await open(reminders);
  await settings();
  reminders.pickTime.mockResolvedValueOnce(null);
  await press("Lunch time, 12:30");
  expect(reminders.save).not.toHaveBeenCalled();
  await press("Lunch time, 12:30");
  expect(saved().lunch).toEqual({ on: true, minute: 780 });
  expect(
    screen.getByRole("button", { name: "Lunch time, 13:00" }),
  ).toBeTruthy();
});

test("refused notifications are explained until the phone allows them", async () => {
  const listen = jest.spyOn(AppState, "addEventListener");
  const { reminders, permit } = phone({ allowed: false, grants: false });
  await open(reminders);
  await settings();
  await fireEvent.press(lunch());
  expect(screen.getByRole("alert")).toBeTruthy();
  await press("Open phone settings");
  expect(reminders.openPhoneSettings).toHaveBeenCalled();
  permit();
  await act(async () =>
    listen.mock.calls.forEach(([, changed]) => changed("active")),
  );
  expect(screen.queryByRole("alert")).toBeNull();
});

test("logging a meal for today is reported, and so is undoing it", async () => {
  const { reminders, tap } = phone();
  await open(reminders);
  expect(reminders.logged).toHaveBeenLastCalledWith(0);
  await tap();
  // The reminder opens the ways to add a meal.
  await press("Search or type");
  await fireEvent.changeText(screen.getByLabelText("Food 1 name"), "Rice");
  await fireEvent.changeText(
    screen.getByLabelText("Food 1 eaten grams"),
    "100",
  );
  await fireEvent.changeText(screen.getByLabelText("Food 1 Energy"), "130");

  // A reminder tapped now must not close this meal.
  await tap();
  expect(screen.getByLabelText("Food 1 name").props.value).toBe("Rice");

  await press("Review meal");
  await press("Add to today");
  const at = reminders.logged.mock.lastCall![0];
  expect(localDay(new Date(at))).toBe(localDay(new Date()));
  await press("Undo");
  expect(reminders.logged).toHaveBeenLastCalledWith(0);
});

test("a tap that opened the app is answered once the diary is ready", async () => {
  const { reminders, tap } = phone();
  await tap();
  await open(reminders);
  expect(screen.getByText("Add a meal")).toBeTruthy();
});

test("phones that can't remind have no such setting", async () => {
  await open();
  await press("Settings");
  expect(screen.queryByText("Meal reminders")).toBeNull();
});

test("a damaged plan turns off only what it can't read", () => {
  expect(readPlan(null)).toEqual(noReminders);
  expect(readPlan("{oops")).toEqual(noReminders);
  expect(readPlan("null")).toEqual(noReminders);
  const plan = readPlan(
    '{"breakfast":{"on":true,"minute":420},"lunch":{"on":true,"minute":9999}}',
  );
  expect(plan.breakfast).toEqual({ on: true, minute: 420 });
  expect(plan.lunch.on).toBe(false);
  expect(planInWords(plan, clock)).toBe("Breakfast 7:00");
});

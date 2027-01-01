import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { AppState } from "react-native";
import { localDay, shift } from "@diary/core";
import type { Book } from "../src/book";
import { type Diary, type Meal, preview } from "../src/features/diary/model";
import {
  nextReminder,
  noReminders,
  readSchedule,
  type Reminders,
  type Schedule,
  scheduleInWords,
  withDay,
} from "../src/features/reminders/model";
import { DayPlan, NextReminder } from "../src/features/reminders";
import { AppShell } from "../src/shell/AppShell";
import { goalStore } from "./goalStore";

const press = async (name: string | RegExp) =>
  fireEvent.press(screen.getByRole("button", { name }));
const clock = (minute: number) =>
  Math.floor(minute / 60) + ":" + String(minute % 60).padStart(2, "0");

/** A phone that keeps the plan and lets a test tap a reminder. */
function phone({ allowed = true, grants = true, schedule = noReminders } = {}) {
  let saved: Schedule = schedule;
  let tapped: string | null = null;
  let answer: (() => void) | undefined;
  const reminders = {
    read: () => saved,
    save: jest.fn((next: Schedule) => {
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
      tapped = null;
      return taken;
    },
    waiting: jest.fn((): ReturnType<Reminders["waiting"]> => null),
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
    tap: (page = "log") => {
      tapped = page;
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
  expect(saved().usual.lunch).toMatchObject({ on: true, minute: 750 });
  expect(saved().usual.dinner.on).toBe(false);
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
  expect(saved().usual.lunch).toMatchObject({ on: true, minute: 780 });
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

const now = localDay(new Date());
const usual: Schedule["usual"] = {
  breakfast: { on: true, minute: 480 },
  lunch: { on: true, minute: 750 },
  dinner: { on: false, minute: 1140 },
};

test("the evening question opens tomorrow, and a change there is only for that day", async () => {
  const tomorrow = shift(now, 1);
  const { reminders, saved, tap } = phone({
    schedule: { ...noReminders, usual },
  });
  await open(reminders);
  await tap(tomorrow);
  expect(
    screen.getByRole("button", { name: "Tomorrow" }).props.accessibilityState,
  ).toEqual({ selected: true });
  await press("Lunch time, 12:30");
  expect(saved().days[tomorrow]!.lunch).toMatchObject({
    on: true,
    minute: 780,
  });
  expect(saved().days[tomorrow]!.breakfast.on).toBe(true);
  expect(saved().usual).toEqual(usual);
  expect(screen.getByText("Only for tomorrow.")).toBeTruthy();

  await press("Same as usual");
  expect(saved().days).toEqual({});
  expect(
    screen.getByRole("button", { name: "Lunch time, 12:30" }),
  ).toBeTruthy();
  await press("Done");
  expect(screen.getByRole("button", { name: "Add meal" })).toBeTruthy();
});

test("a question from an earlier day opens today", async () => {
  const { reminders, tap } = phone();
  await open(reminders);
  await tap(shift(now, -1));
  expect(
    screen.getByRole("button", { name: "Today" }).props.accessibilityState,
  ).toEqual({ selected: true });
});

test("asking about each day can be turned on without usual times", async () => {
  const { reminders, saved } = phone({ allowed: false });
  await open(reminders);
  await settings();
  await press("Ask me, Night before");
  expect(saved().ask).toEqual({ when: "evening", minute: 1260 });
  expect(reminders.allow).toHaveBeenCalled();
  await press("Ask about tomorrow time, 21:00");
  expect(saved().ask.minute).toBe(780);
  await press("Ask me, Night before");
  expect(saved().ask.minute).toBe(780);
  await press("Back");
  expect(screen.getByText("Planned day by day")).toBeTruthy();
});

test("Today shows a postponed reminder, and nothing without reminders", async () => {
  const { reminders } = phone({ schedule: { ...noReminders, usual } });
  reminders.waiting.mockReturnValue({ meal: "lunch", minute: 800 });
  await open(reminders);
  await press("Reminders: Lunch again at 13:20");
  expect(screen.getByRole("header", { name: "Reminders" })).toBeTruthy();
  await screen.unmount();
  await open(phone().reminders);
  expect(screen.queryByRole("button", { name: /^Reminders/ })).toBeNull();
});

test("Today says when notifications are off instead of promising a reminder", async () => {
  const { reminders } = phone({
    allowed: false,
    schedule: { ...noReminders, usual },
  });
  await open(reminders);
  await press("Reminders: Notifications are off");
  expect(screen.getByText("Open phone settings")).toBeTruthy();
});

test("a reminder skipped for a logged meal says why, and setting it again brings it back", async () => {
  const at = (clock: string) => new Date(now + "T" + clock).getTime();
  const time = jest.spyOn(Date, "now").mockReturnValue(at("12:16"));
  const day = {
    ...usual,
    breakfast: { on: false, minute: 480 },
    lunch: { on: true, minute: 780, set: at("08:00") },
  };
  const { reminders, saved } = phone({
    schedule: { ...noReminders, usual: day },
  });
  await render(
    <>
      <NextReminder
        reminders={reminders}
        today={now}
        logged={at("11:50")}
        open={jest.fn()}
      />
      <DayPlan
        reminders={reminders}
        today={now}
        start={now}
        logged={at("11:50")}
        done={jest.fn()}
        openUsual={jest.fn()}
      />
    </>,
  );
  const why = "Lunch at 13:00 is skipped. You logged a meal at 11:50.";
  expect(screen.getByText(why)).toBeTruthy();
  expect(screen.getByText("Lunch tomorrow at 13:00")).toBeTruthy();
  // The same time again is enough.
  await press("Lunch time, 13:00, skipped");
  expect(saved().days[now]!.lunch.set).toBe(at("12:16"));
  expect(
    screen.queryByText(/is skipped because you logged a meal at/),
  ).toBeNull();
  time.mockRestore();
});

test("the next reminder follows the day's plan and the last meal", () => {
  const day = "2026-12-31";
  const at = (clock: string) => new Date(day + "T" + clock).getTime();
  const schedule = { ...noReminders, usual };
  const next = (of: Schedule, now: string, logged?: string) => {
    const found = nextReminder(of, day, at(now), logged ? at(logged) : 0);
    return [found.next, found.skipped].map(
      (one) => one && [one.day, one.meal, one.minute].join(" "),
    );
  };
  const lunch = day + " lunch 750";
  const tomorrow = "2027-01-01 breakfast 480";
  expect(next(schedule, "10:00")).toEqual([lunch, undefined]);
  // Logged at 11:00, so lunch at 12:30 stays quiet.
  expect(next(schedule, "11:10", "11:00")).toEqual([tomorrow, lunch]);
  expect(next(schedule, "11:10", "10:30")).toEqual([lunch, undefined]);
  // Chosen after that meal, so it was wanted.
  const again = {
    ...schedule,
    usual: { ...usual, lunch: { ...usual.lunch, set: at("11:05") } },
  };
  expect(next(again, "11:10", "11:00")).toEqual([lunch, undefined]);
  // A meal logged later still answers it.
  expect(next(again, "11:10", "11:08")).toEqual([tomorrow, lunch]);
  const late = withDay(
    schedule,
    day,
    { ...usual, lunch: { on: true, minute: 840 } },
    day,
  );
  expect(next(late, "13:00")).toEqual([day + " lunch 840", undefined]);
  // Yesterday's plan is dropped with the next change.
  expect(withDay(late, "2027-01-01", usual, "2027-01-01").days).toEqual({
    "2027-01-01": usual,
  });
  expect(next(noReminders, "00:00")).toEqual([undefined, undefined]);
});

test("a damaged schedule turns off only what it can't read", () => {
  for (const text of [null, "{oops", "null", "[]"])
    expect(readSchedule(text)).toEqual(noReminders);
  const schedule = readSchedule(
    '{"usual":{"breakfast":{"on":true,"minute":420},"lunch":{"on":true,"minute":9999}},"ask":{"when":"noon","minute":1}}',
  );
  expect(schedule.usual.breakfast).toEqual({ on: true, minute: 420 });
  expect(schedule.usual.lunch.on).toBe(false);
  expect(schedule.ask.when).toBe("never");
  expect(scheduleInWords(schedule, clock)).toBe("Breakfast 7:00");
});

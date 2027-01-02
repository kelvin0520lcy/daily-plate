import { readFileSync } from "node:fs";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { AppState } from "react-native";
import { localDay, shift } from "@diary/core";
import type { Book } from "../src/book";
import { type Diary, type Meal, preview } from "../src/features/diary/model";
import {
  isAnswered,
  nextReminder,
  noReminders,
  readSchedule,
  type Recorded,
  remindAt,
  type Reminders,
  type Schedule,
  scheduleInWords,
  withDay,
} from "../src/features/reminders/model";
import { DayPlan } from "../src/features/reminders";
import { AppShell } from "../src/shell/AppShell";
import { goalStore } from "./goalStore";
import { personStore } from "./personStore";

const now = localDay(new Date());

const press = async (name: string | RegExp) =>
  fireEvent.press(screen.getByRole("button", { name }));
const clock = (minute: number) =>
  Math.floor(minute / 60) + ":" + String(minute % 60).padStart(2, "0");

/** A phone that keeps the plan and lets a test tap a reminder. */
function phone({ allowed = true, grants = true, schedule = noReminders } = {}) {
  let saved: Schedule = schedule;
  let tapped: string | null = null;
  let answer: (() => void) | undefined;
  let changed: (() => void) | undefined;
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
    recorded: jest.fn((_day: string, times: Recorded) => times),
    postpone: jest.fn(),
    sent: jest.fn((): ReturnType<Reminders["sent"]> => ({})),
    clearTap: jest.fn(),
    takeTap: () => {
      const taken = tapped;
      tapped = null;
      return taken;
    },
    waiting: jest.fn((): ReturnType<Reminders["waiting"]> => []),
    came: () => ({}),
    onChange: (next: () => void) => {
      changed = next;
      return () => {
        changed = undefined;
      };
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
    /** Something was pressed on a notification. */
    change: () => act(async () => changed?.()),
    permit: () => {
      allowed = true;
    },
    tap: (page = "lunch") => {
      tapped = page;
      return act(async () => answer?.());
    },
  };
}

async function open(reminders?: Reminders, name?: string) {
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
    person: personStore(name),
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
async function typeRice() {
  await fireEvent.changeText(screen.getByLabelText("Food 1 name"), "Rice");
  await fireEvent.changeText(
    screen.getByLabelText("Food 1 eaten grams"),
    "100",
  );
  await fireEvent.changeText(screen.getByLabelText("Food 1 Energy"), "130");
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

test("a tapped lunch reminder adds lunch, and recording or undoing it is reported", async () => {
  const { reminders, tap } = phone();
  await open(reminders);
  expect(reminders.recorded).toHaveBeenLastCalledWith(now, {});
  await tap();
  // The reminder opens the ways to add that meal.
  expect(screen.getByText("Add lunch")).toBeTruthy();
  await press("Search or type");
  await typeRice();

  // A reminder tapped now must not close this meal.
  expect(reminders.clearTap).toHaveBeenCalledTimes(1);
  await tap("dinner");
  expect(screen.getByLabelText("Food 1 name").props.value).toBe("Rice");
  // Dinner's reminder stays on the phone, because the app did not open it.
  expect(reminders.clearTap).toHaveBeenCalledTimes(1);

  await press("Review meal");
  await press("Add to today");
  expect(reminders.recorded).toHaveBeenLastCalledWith(now, {
    lunch: expect.any(Number),
  });
  await press("Undo");
  expect(reminders.recorded).toHaveBeenLastCalledWith(now, {});
});

test.each(["photo", "ate"])(
  "a postponed reminder adds its meal: %s",
  async (page) => {
    const { reminders, tap } = phone();
    await open(reminders);
    await tap(page + "/dinner");
    // No sheet in between, because the button said how.
    expect(screen.queryByText("Add dinner")).toBeNull();
    if (page === "ate")
      expect(screen.getByText("What did you have for dinner?")).toBeTruthy();
    await press(page === "photo" ? "Enter manually" : "Enter it myself");
    await typeRice();
    await press("Review meal");
    await press("Add to today");
    expect(reminders.recorded).toHaveBeenLastCalledWith(now, {
      dinner: expect.any(Number),
    });
  },
);

test("a clock that is closed again leaves the reminder on the phone", async () => {
  const { reminders, tap } = phone();
  await open(reminders);
  reminders.pickTime.mockResolvedValueOnce(null);
  await tap(now + "/lunch");
  expect(reminders.pickTime).toHaveBeenCalled();
  expect(reminders.clearTap).not.toHaveBeenCalled();
  // A question has nothing more to ask once its day is open.
  await tap(now);
  expect(reminders.clearTap).toHaveBeenCalled();
});

test("a tap that opened the app is answered once the diary is ready", async () => {
  const { reminders, tap } = phone();
  await tap();
  await open(reminders);
  expect(screen.getByText("Add lunch")).toBeTruthy();
});

test("a tap on a reminder from before an update still adds a meal", async () => {
  const { reminders, tap } = phone();
  await open(reminders);
  await tap("log");
  expect(screen.getByText("Add a meal")).toBeTruthy();
});

test("phones that can't remind have no such setting", async () => {
  await open();
  await press("Settings");
  expect(screen.queryByText("Meal reminders")).toBeNull();
});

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

test("Pick a time opens the clock for that meal, and backing out leaves the plan", async () => {
  const { reminders, tap } = phone({
    schedule: { ...noReminders, usual },
  });
  await open(reminders);
  reminders.pickTime.mockResolvedValueOnce(null);
  await tap(now + "/dinner");
  expect(reminders.pickTime).toHaveBeenCalledTimes(1);
  expect(reminders.save).not.toHaveBeenCalled();
  expect(screen.getByText("When will I eat?")).toBeTruthy();
  // Another tap opens it again, although the page is already there.
  await tap(now + "/dinner");
  expect(reminders.pickTime).toHaveBeenCalledTimes(2);
  // Yesterday's meal can no longer be moved.
  await tap(shift(now, -1) + "/dinner");
  expect(reminders.pickTime).toHaveBeenCalledTimes(2);
});

test("a time picked from a reminder is exact, and the meal time stays", async () => {
  const at = (clock: string) => new Date(now + "T" + clock).getTime();
  jest.useFakeTimers({ now: at("12:21"), doNotFake: ["nextTick"] });
  const { reminders } = phone({
    schedule: { ...noReminders, usual, before: { minutes: 10 } },
  });
  const page = (key: string) => (
    <DayPlan
      key={key}
      reminders={reminders}
      today={now}
      start={now}
      move="lunch"
      recorded={{}}
      settings={jest.fn()}
      done={jest.fn()}
    />
  );
  await render(page("ahead"));
  expect(reminders.pickTime).toHaveBeenCalledWith(
    expect.any(Number),
    "Remind me about lunch at",
  );
  expect(reminders.postpone).toHaveBeenCalledWith("lunch", 780);
  expect(reminders.save).not.toHaveBeenCalled();
  reminders.pickTime.mockResolvedValueOnce(700);
  await screen.rerender(page("passed"));
  expect(reminders.postpone).toHaveBeenCalledTimes(1);
  expect(
    screen.getByText("11:40 has passed, so no reminder was set."),
  ).toBeTruthy();
  jest.useRealTimers();
});

test("an early reminder that came says when, until the time is set again", async () => {
  const at = (clock: string) => new Date(now + "T" + clock).getTime();
  jest.useFakeTimers({ now: at("12:22"), doNotFake: ["nextTick"] });
  // On time was chosen after the reminder came.
  const { reminders } = phone({
    schedule: {
      ...noReminders,
      usual,
      before: { minutes: 0, set: at("12:21") },
    },
  });
  reminders.sent.mockReturnValue({ lunch: at("12:20"), breakfast: 1 });
  await render(
    <DayPlan
      reminders={reminders}
      today={now}
      start={now}
      recorded={{}}
      settings={jest.fn()}
      done={jest.fn()}
    />,
  );
  const why = /^Your lunch reminder has come/;
  expect(screen.getByText(why)).toBeTruthy();
  expect(screen.getByText("Breakfast  Passed")).toBeTruthy();
  await press("Lunch time, 12:30, reminded at 12:20");
  expect(screen.queryByText(why)).toBeNull();
  expect(
    screen.getByRole("button", { name: "Lunch time, 13:00, usually 12:30" }),
  ).toBeTruthy();
  jest.useRealTimers();
});

test("the screens decide as the phone does", () => {
  const at = (clock: string) => new Date(now + "T" + clock).getTime();
  const examples = readFileSync("tools/reminder-test/examples.txt", "utf8")
    .split("\n")
    .filter((line) => line && !line.startsWith("#"));
  expect(examples.length).toBeGreaterThan(5);
  for (const line of examples) {
    const [meal, before, set, recorded, comes, shown] = line.split(/\s+/);
    const minute = (at(meal!) - at("00:00")) / 60000;
    const lunch = { on: true, minute, set: at(set!) };
    const schedule = { ...noReminders, before: { minutes: Number(before) } };
    const answered = isAnswered({ ...usual, lunch }, "lunch", {
      lunch: recorded === "-" ? 0 : at(recorded!),
    });
    expect([line, clock(remindAt(schedule, lunch, now))]).toEqual([
      line,
      clock((at(comes!) - at("00:00")) / 60000),
    ]);
    expect([line, answered]).toEqual([line, shown === "no"]);
  }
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
  await press("Reminder settings");
  await press("Ask me, Night before");
  expect(saved().ask).toEqual({ when: "evening", minute: 1260 });
  expect(reminders.allow).toHaveBeenCalled();
  await press("Ask about tomorrow time, 21:00");
  expect(saved().ask.minute).toBe(780);
  await press("Ask me, Night before");
  expect(saved().ask.minute).toBe(780);
  await press("Back");
  await press("Back");
  expect(screen.getByText("Planned day by day")).toBeTruthy();
});

test("Today shows a postponed reminder, and nothing without reminders", async () => {
  const { reminders, saved } = phone({
    schedule: {
      ...noReminders,
      usual: { ...noReminders.usual, lunch: { on: true, minute: 0 } },
    },
  });
  const late = { meal: "lunch", minute: 1439 } as const;
  reminders.waiting.mockReturnValue([late]);
  await open(reminders);
  await press("Reminders: Lunch again at 23:59");
  // The plan shows the later time. Tomorrow keeps its own.
  const row = "Lunch reminds again at 23:59. Meal at 0:00";
  expect(screen.getByRole("button", { name: row })).toBeTruthy();
  await press("Tomorrow");
  expect(screen.getByRole("button", { name: "Lunch time, 0:00" })).toBeTruthy();
  await press("Today");
  expect(screen.getByRole("button", { name: row })).toBeTruthy();
  // A time chosen here moves the reminder, which is the time it shows.
  reminders.pickTime.mockResolvedValueOnce(1439);
  await press(row);
  expect(reminders.postpone).toHaveBeenCalledWith("lunch", 1439);
  reminders.pickTime.mockResolvedValueOnce(0);
  await press(row);
  expect(
    screen.getByText("0:00 has passed, so no reminder was set."),
  ).toBeTruthy();
  expect(reminders.save).not.toHaveBeenCalled();
  // Turning it off is a change of plan, which the phone answers by dropping it.
  await fireEvent.press(lunch());
  expect(saved().days[now]!.lunch.on).toBe(false);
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

test("a recorded meal needs no reminder unless its time is set again", async () => {
  const at = (clock: string) => new Date(now + "T" + clock).getTime();
  jest.useFakeTimers({ now: at("12:16"), doNotFake: ["nextTick"] });
  const day = { ...usual, lunch: { on: true, minute: 780, set: at("08:00") } };
  const { reminders, saved } = phone({
    schedule: { ...noReminders, usual: day },
  });
  await render(
    <DayPlan
      reminders={reminders}
      today={now}
      start={now}
      recorded={{ lunch: at("11:50") }}
      settings={jest.fn()}
      done={jest.fn()}
    />,
  );
  const why = /^Lunch is recorded, so its reminder won’t come/;
  expect(screen.getByText(why)).toBeTruthy();
  // The same time again is enough.
  await press("Lunch time, 13:00, recorded");
  expect(saved().days[now]!.lunch.set).toBe(at("12:16"));
  expect(screen.queryByText(why)).toBeNull();
  jest.useRealTimers();
});

test("the next reminder follows the day's plan and what is recorded", () => {
  const day = "2026-12-31";
  const schedule = { ...noReminders, usual };
  const next = (...[of, minute, recorded]: [Schedule, number, Recorded?]) => {
    const found = nextReminder(of, day, minute, recorded);
    return found && [found.day, found.meal, found.minute];
  };
  expect(next(schedule, 600)).toEqual([day, "lunch", 750]);
  // Only lunch answers lunch.
  expect(next(schedule, 670, { breakfast: 9 })).toEqual([day, "lunch", 750]);
  expect(next(schedule, 670, { lunch: 9 })).toEqual([
    "2027-01-01",
    "breakfast",
    480,
  ]);
  const again = { ...usual, lunch: { ...usual.lunch, set: 10 } };
  expect(next({ ...schedule, usual: again }, 670, { lunch: 9 })).toEqual([
    day,
    "lunch",
    750,
  ]);
  // The earliest comes first, postponed or not.
  const both = { ...usual, dinner: { on: true, minute: 1140 } };
  const then = (minute: number) =>
    nextReminder({ ...schedule, usual: both }, day, 760, {}, [
      { meal: "lunch", minute },
    ]);
  expect(then(1150)).toMatchObject({ meal: "dinner", again: false });
  expect(then(800)).toMatchObject({ meal: "lunch", again: true });
  // Recording lunch ends a postponed one as well.
  expect(
    nextReminder(schedule, day, 760, { lunch: 9 }, [
      { meal: "lunch", minute: 800 },
    ]),
  ).toMatchObject({ meal: "breakfast" });
  const late = withDay(
    schedule,
    day,
    { ...usual, lunch: { on: true, minute: 840 } },
    day,
  );
  expect(next(late, 780)).toEqual([day, "lunch", 840]);
  // Yesterday's plan is dropped with the next change.
  expect(withDay(late, "2027-01-01", usual, "2027-01-01").days).toEqual({
    "2027-01-01": usual,
  });
  expect(next(noReminders, 0)).toBeUndefined();
});

test("postponing from a notification changes the open app at once", async () => {
  const { reminders, change } = phone({
    schedule: {
      ...noReminders,
      usual: { ...noReminders.usual, lunch: { on: true, minute: 0 } },
    },
  });
  await open(reminders);
  expect(
    screen.getByRole("button", { name: "Reminders: Lunch tomorrow at 0:00" }),
  ).toBeTruthy();
  reminders.waiting.mockReturnValue([{ meal: "lunch", minute: 1439 }]);
  await change();
  expect(
    screen.getByRole("button", { name: "Reminders: Lunch again at 23:59" }),
  ).toBeTruthy();
  await press("Settings");
  expect(screen.getByText("Today: Lunch again 23:59")).toBeTruthy();
  // Someone who uses reminders starts on today, with the usual times beside it.
  await press("Meal reminders");
  expect(screen.getByText("Lunch  Reminds again at")).toBeTruthy();
  await press("Usual");
  expect(screen.getByRole("button", { name: "Lunch time, 0:00" })).toBeTruthy();
  await press("Back");
  expect(screen.getByText("Today: Lunch again 23:59")).toBeTruthy();
});

test("a changed day names the usual time, which stays as it was", async () => {
  const { reminders, saved, tap } = phone({
    schedule: { ...noReminders, usual },
  });
  await open(reminders);
  await tap(shift(now, 1));
  await press("Lunch time, 12:30");
  const row = "Lunch time, 13:00, usually 12:30";
  expect(screen.getByRole("button", { name: row })).toBeTruthy();
  await press("Usual");
  expect(
    screen.getByRole("button", { name: "Lunch time, 12:30" }),
  ).toBeTruthy();
  expect(saved().usual).toEqual(usual);
});

test("reminders can come before the meal", async () => {
  const { reminders, saved } = phone();
  await open(reminders);
  await settings();
  // The same settings open from every day, and Back returns to that day.
  await press("Tomorrow");
  await press("Reminder settings");
  await press("Remind me, 10 min");
  expect(saved().before).toEqual({ minutes: 10, set: expect.any(Number) });
  await press("Back");
  expect(screen.getByText("10 min before")).toBeTruthy();
  expect(
    screen.getByRole("button", { name: "Tomorrow" }).props.accessibilityState,
  ).toEqual({ selected: true });

  const day = "2026-12-31";
  const at = (clock: string) => new Date(day + "T" + clock).getTime();
  const early = {
    ...noReminders,
    usual,
    before: { minutes: 10, set: at("08:00") },
  };
  expect(nextReminder(early, day, 600)).toMatchObject({ minute: 750, at: 740 });
  // Once that has come, the next one is tomorrow's.
  expect(nextReminder(early, day, 740)).toMatchObject({ meal: "breakfast" });
  // On time chosen while that one shows, which asks for no second one.
  const switched = { ...early, before: { minutes: 0, set: at("12:21") } };
  const came = { lunch: at("12:20") };
  const next = (schedule: Schedule) =>
    nextReminder(schedule, day, 741, {}, [], came);
  expect(next(switched)).toMatchObject({ day: "2027-01-01" });
  // A new time for lunch does.
  const moved = { on: true, minute: 800, set: at("12:21") };
  expect(
    next({ ...switched, usual: { ...usual, lunch: moved } }),
  ).toMatchObject({ day, meal: "lunch", minute: 800 });
  // Too late for 10 minutes before, so it comes with the meal.
  const soon = { on: true, minute: 750, set: at("12:25") };
  const rushed = { ...early, usual: { ...usual, lunch: soon } };
  expect(nextReminder(rushed, day, 745)).toMatchObject({ at: 750 });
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
  expect(scheduleInWords(schedule, clock, now)).toBe("Breakfast 7:00");
});

test("the day's plan asks by name when there is one", async () => {
  const { reminders, tap } = phone({ schedule: { ...noReminders, usual } });
  await open(reminders, "Kelvin");
  await tap(now);
  expect(screen.getByText(/^(Good \w+|Hi), Kelvin$/)).toBeTruthy();
  expect(screen.getByText("When will you eat today?")).toBeTruthy();
  await press("Tomorrow");
  expect(screen.getByText("When will you eat tomorrow?")).toBeTruthy();
});

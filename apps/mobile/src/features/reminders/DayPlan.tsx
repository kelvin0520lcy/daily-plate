import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { shift } from "@diary/core";
import { Action, styles as s } from "../../ui/controls";
import { Handwritten } from "../../ui/Handwritten";
import { MenuRow } from "../../ui/MenuRow";
import { Segments } from "../../ui/Segments";
import { MealTimes, usePermission } from "./MealTimes";
import {
  inUse,
  isAnswered,
  mealNames,
  type MealTime,
  mealTimes,
  type Plan,
  planFor,
  type Recorded,
  type Reminders,
  type Schedule,
  withDay,
} from "./model";
import { minuteNow } from "./now";
import { useSchedule } from "./useSchedule";

/** The reminders of today, tomorrow and usually. A day that is changed leaves the usual times alone. */
export function DayPlan({
  reminders,
  today,
  start,
  move,
  recorded,
  greeting,
  settings,
  done,
}: {
  reminders: Reminders;
  today: string;
  /** A day, or "usual". */
  start: string;
  /** A meal whose clock opens at once, after "Pick a time". */
  move?: MealTime;
  /** What is recorded for today. */
  recorded: Recorded;
  /** Greets the person by name, if they gave one. */
  greeting?: string;
  /** Opens what goes for every reminder, and comes back to this day. */
  settings: (day: string) => void;
  done: () => void;
}) {
  const { schedule, waiting, save } = useSchedule(reminders);
  const [day, setDay] = useState(start);
  const { request, problem } = usePermission(reminders);
  const plan = planFor(schedule, day);
  function keep(next: Schedule) {
    save(next);
    if (inUse(next)) void request();
  }
  const change = (next?: Plan) => keep(withDay(schedule, day, next, today));
  useEffect(() => {
    if (!move) return;
    // A little later than now, on a round five minutes.
    const soon = Math.min(Math.ceil((minuteNow() + 15) / 5) * 5, 24 * 60 - 1);
    void reminders.pickTime(soon, mealNames[move]).then((minute) => {
      if (minute !== null)
        change({ ...plan, [move]: { on: true, minute, set: Date.now() } });
    });
    // Once, for the tap that opened this page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const isToday = day === today;
  const isDone = (meal: MealTime) =>
    isToday && isAnswered(plan, meal, recorded);
  const hasPassed = (meal: MealTime) =>
    isToday && plan[meal].minute <= minuteNow();
  const later = isToday ? waiting.filter(({ meal }) => !isDone(meal)) : [];
  const answered = mealTimes.find(
    (meal) => plan[meal].on && isDone(meal) && !hasPassed(meal),
  );
  const own = !!schedule.days[day];
  const tabs = (
    <Segments
      choices={[
        [today, "Today"],
        [shift(today, 1), "Tomorrow"],
        ["usual", "Usual"],
      ]}
      value={day}
      change={setDay}
    />
  );
  const { ask, before } = schedule;
  const more = (
    <MenuRow
      label="Reminder settings"
      note={
        (before.minutes ? before.minutes + " min before" : "On time") +
        (ask.when === "never"
          ? ""
          : ", asks " +
            (ask.when === "evening" ? "the night before" : "in the morning"))
      }
      onPress={() => settings(day)}
    />
  );
  if (day === "usual")
    return (
      <>
        {tabs}
        <View style={{ gap: 6 }}>
          <Handwritten>My usual times</Handwritten>
          <MealTimes
            plan={schedule.usual}
            change={(usual) => keep({ ...schedule, usual })}
            reminders={reminders}
          />
        </View>
        {inUse(schedule) && problem}
        <Text style={s.note}>
          A reminder stays away once that meal is recorded.
        </Text>
        {more}
      </>
    );
  return (
    <>
      {tabs}
      <View style={{ gap: 6 }}>
        {!!greeting && <Text style={s.number}>{greeting}</Text>}
        <Handwritten>
          {greeting
            ? "When will you eat " + (isToday ? "today?" : "tomorrow?")
            : "When will I eat?"}
        </Handwritten>
        <MealTimes
          plan={plan}
          change={change}
          note={(meal) =>
            isDone(meal) ? "Recorded" : hasPassed(meal) ? "Passed" : undefined
          }
          postponed={Object.fromEntries(
            later.map(({ meal, minute }) => [meal, minute]),
          )}
          usual={schedule.usual}
          reminders={reminders}
        />
      </View>
      {answered && (
        <Text accessibilityLiveRegion="polite" style={s.text}>
          {mealNames[answered]} is recorded, so its reminder won’t come. Set the
          time again if you still want it.
        </Text>
      )}
      {problem}
      <Text accessibilityLiveRegion="polite" style={s.note}>
        {own || later.length
          ? "Only for " + (isToday ? "today" : "tomorrow") + "."
          : "Same as your usual times. A change here is only for " +
            (isToday ? "today." : "tomorrow.")}
      </Text>
      {more}
      <Action title="Done" onPress={done} />
      {own && (
        <Action
          kind="light"
          title="Same as usual"
          onPress={() => change(undefined)}
        />
      )}
    </>
  );
}

import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { shift } from "@diary/core";
import { Action, styles as s } from "../../ui/controls";
import { Handwritten } from "../../ui/Handwritten";
import { MenuRow } from "../../ui/MenuRow";
import { Segments } from "../../ui/Segments";
import { MealTimes, usePermission } from "./MealTimes";
import {
  isAnswered,
  mealNames,
  type MealTime,
  mealTimes,
  type Plan,
  planFor,
  planInWords,
  type Recorded,
  type Reminders,
  withDay,
} from "./model";
import { minuteNow } from "./now";

/** The reminders of today or tomorrow. A change here leaves the usual times alone. */
export function DayPlan({
  reminders,
  today,
  start,
  move,
  recorded,
  greeting,
  done,
  openUsual,
}: {
  reminders: Reminders;
  today: string;
  start: string;
  /** A meal whose clock opens at once, after "Pick a time". */
  move?: MealTime;
  /** What is recorded for today. */
  recorded: Recorded;
  /** Greets the person by name, if they gave one. */
  greeting?: string;
  done: () => void;
  openUsual: () => void;
}) {
  const [schedule, setSchedule] = useState(() => reminders.read());
  const [day, setDay] = useState(start);
  const { request, problem } = usePermission(reminders);
  const plan = planFor(schedule, day);
  function change(next?: Plan) {
    const changed = withDay(schedule, day, next, today);
    reminders.save(changed);
    setSchedule(changed);
    if (next && mealTimes.some((meal) => next[meal].on)) void request();
  }
  useEffect(() => {
    if (!move) return;
    // A little later than now, on a round five minutes.
    const soon = Math.min(Math.ceil((minuteNow() + 15) / 5) * 5, 24 * 60 - 1);
    void reminders.pickTime(soon).then((minute) => {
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
  const later = isToday
    ? reminders.waiting().filter(({ meal }) => !isDone(meal))
    : [];
  const answered = mealTimes.find(
    (meal) => plan[meal].on && isDone(meal) && !hasPassed(meal),
  );
  const own = !!schedule.days[day];
  return (
    <>
      <Segments
        choices={[
          [today, "Today"],
          [shift(today, 1), "Tomorrow"],
        ]}
        value={day}
        change={setDay}
      />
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
          reminders={reminders}
        />
      </View>
      {later.map(({ meal }) => (
        <Text key={meal} style={s.note}>
          {mealNames[meal]} was due at {reminders.clock(plan[meal].minute)}.
          Turn it off if you don’t want to be asked again.
        </Text>
      ))}
      {answered && (
        <Text accessibilityLiveRegion="polite" style={s.text}>
          {mealNames[answered]} is recorded, so its reminder won’t come. Set the
          time again if you still want it.
        </Text>
      )}
      {problem}
      <Text accessibilityLiveRegion="polite" style={s.note}>
        {own
          ? "Only for " + (isToday ? "today" : "tomorrow") + "."
          : "These are your usual times. A change here is only for this day."}
      </Text>
      <Action title="Done" onPress={done} />
      {own && (
        <Action
          kind="light"
          title="Same as usual"
          onPress={() => change(undefined)}
        />
      )}
      <MenuRow
        label="My usual times"
        note={planInWords(schedule.usual, reminders.clock)}
        onPress={openUsual}
      />
    </>
  );
}

import { useState } from "react";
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
  recorded,
  done,
  openUsual,
}: {
  reminders: Reminders;
  today: string;
  start: string;
  /** What is recorded for today. */
  recorded: Recorded;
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
  const isToday = day === today;
  const isDone = (meal: MealTime) =>
    isToday && isAnswered(plan, meal, recorded);
  const hasPassed = (meal: MealTime) =>
    isToday && plan[meal].minute <= minuteNow();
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
        <Handwritten>When will I eat?</Handwritten>
        <MealTimes
          plan={plan}
          change={change}
          note={(meal) =>
            isDone(meal) ? "Recorded" : hasPassed(meal) ? "Passed" : undefined
          }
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

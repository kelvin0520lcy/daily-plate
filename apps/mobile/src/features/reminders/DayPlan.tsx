import { useState } from "react";
import { Text, View } from "react-native";
import { shift } from "@diary/core";
import { Action, styles as s } from "../../ui/controls";
import { Handwritten } from "../../ui/Handwritten";
import { MenuRow } from "../../ui/MenuRow";
import { Segments } from "../../ui/Segments";
import { MealTimes, usePermission } from "./MealTimes";
import {
  isSkipped,
  mealNames,
  type MealTime,
  mealTimes,
  type Plan,
  planFor,
  planInWords,
  type Reminders,
  withDay,
} from "./model";
import { minuteNow } from "./now";

/** The reminders of today or tomorrow. A change here leaves the usual times alone. */
export function DayPlan({
  reminders,
  today,
  start,
  logged,
  done,
  openUsual,
}: {
  reminders: Reminders;
  today: string;
  start: string;
  /** When today's last meal was logged, in milliseconds, or 0. */
  logged: number;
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
  const isQuiet = (meal: MealTime) => isSkipped(plan, meal, day, logged);
  const skipped = mealTimes.find(isQuiet);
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
          note={(meal) => {
            if (isQuiet(meal)) return "Skipped";
            if (day === today && plan[meal].minute <= minuteNow())
              return "Passed";
          }}
          reminders={reminders}
        />
      </View>
      {skipped && (
        <Text accessibilityLiveRegion="polite" style={s.text}>
          {mealNames[skipped]} is skipped because you logged a meal at{" "}
          {reminders.clock(minuteNow(new Date(logged)))}. Set its time again if
          you still want it.
        </Text>
      )}
      {problem}
      <Text accessibilityLiveRegion="polite" style={s.note}>
        {own
          ? "Only for " + (day === today ? "today" : "tomorrow") + "."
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

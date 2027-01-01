import { useState } from "react";
import { Text, View } from "react-native";
import { styles as s } from "../../ui/controls";
import { Handwritten } from "../../ui/Handwritten";
import { Segments } from "../../ui/Segments";
import { MealTimes, TimeRow, usePermission } from "./MealTimes";
import {
  askTimes,
  inUse,
  mealTimes,
  type Reminders,
  type Schedule,
} from "./model";

/** The usual times, and whether the phone asks about the next day. */
export function RemindersScreen({ reminders }: { reminders: Reminders }) {
  const [schedule, setSchedule] = useState(() => reminders.read());
  const { request, problem } = usePermission(reminders);
  const { usual, ask } = schedule;
  function change(next: Schedule) {
    reminders.save(next);
    setSchedule(next);
    if (inUse(next)) void request();
  }
  return (
    <>
      <View style={{ gap: 6 }}>
        <Handwritten>My usual times</Handwritten>
        <MealTimes
          plan={usual}
          change={(plan) => change({ ...schedule, usual: plan })}
          reminders={reminders}
        />
      </View>
      <View style={{ gap: 10 }}>
        <Text accessibilityRole="header" style={s.heading}>
          Do your meal times change?
        </Text>
        <Text style={s.note}>
          Daily Plate can ask about each day.{" "}
          {mealTimes.some((meal) => usual[meal].on)
            ? "If you don’t answer, your usual times are used."
            : "With no usual times on, you get no reminders until you answer."}
        </Text>
        <Segments
          name="Ask me"
          choices={[
            ["never", "Don’t ask"],
            ["evening", "Night before"],
            ["morning", "Morning"],
          ]}
          value={ask.when}
          change={(when) => {
            // Tapping the same answer again must not reset its time.
            if (when === ask.when) return;
            change({
              ...schedule,
              ask: {
                when,
                minute: when === "never" ? ask.minute : askTimes[when],
              },
            });
          }}
        />
        {ask.when !== "never" && (
          <TimeRow
            first
            name={
              ask.when === "evening" ? "Ask about tomorrow" : "Ask about today"
            }
            minute={ask.minute}
            reminders={reminders}
            pick={(minute) => change({ ...schedule, ask: { ...ask, minute } })}
          />
        )}
      </View>
      {inUse(schedule) && problem}
      <Text style={s.note}>
        A reminder stays away once that meal is recorded. Your phone may show it
        a little late to save battery.
      </Text>
    </>
  );
}

import { Text, View } from "react-native";
import { styles as s } from "../../ui/controls";
import { Segments } from "../../ui/Segments";
import { TimeRow, usePermission } from "./MealTimes";
import {
  askTimes,
  inUse,
  mealTimes,
  type Reminders,
  type Schedule,
} from "./model";
import { useSchedule } from "./useSchedule";

/** What goes for every reminder, whichever day it is for. */
export function ReminderSettings({ reminders }: { reminders: Reminders }) {
  const { schedule, save } = useSchedule(reminders);
  const { request, problem } = usePermission(reminders);
  const { usual, ask, before } = schedule;
  function change(next: Schedule) {
    save(next);
    if (inUse(next)) void request();
  }
  return (
    <>
      <View style={{ gap: 10 }}>
        <Text accessibilityRole="header" style={s.heading}>
          Remind me earlier?
        </Text>
        <Segments
          name="Remind me"
          choices={[
            ["0", "On time"],
            ["10", "10 min"],
            ["15", "15 min"],
            ["30", "30 min"],
          ]}
          value={String(before.minutes)}
          change={(minutes) =>
            change({
              ...schedule,
              before: { minutes: Number(minutes), set: Date.now() },
            })
          }
        />
        <Text style={s.note}>
          {before.minutes
            ? "Before each meal, every day."
            : "At the time of each meal."}
        </Text>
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
    </>
  );
}

import { useEffect, useState } from "react";
import { AppState, Pressable, Text, View } from "react-native";
import { Icon } from "../../ui/art";
import { Action, color, styles as s } from "../../ui/controls";
import { Handwritten } from "../../ui/Handwritten";
import { font } from "../../ui/theme";
import { Switch } from "../../ui/Toggle";
import {
  mealNames,
  mealTimes,
  type MealTime,
  type Plan,
  type Reminders,
} from "./model";

export function RemindersScreen({ reminders }: { reminders: Reminders }) {
  const [plan, setPlan] = useState(() => reminders.read());
  const [allowed, setAllowed] = useState(() => reminders.allowed());
  useEffect(() => {
    // The answer can change in the phone's settings while this page is open.
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "active") setAllowed(reminders.allowed());
    });
    return () => listener.remove();
  }, [reminders]);
  async function change(meal: MealTime, next: Plan[MealTime]) {
    const changed = { ...plan, [meal]: next };
    reminders.save(changed);
    setPlan(changed);
    if (next.on && !reminders.allowed()) setAllowed(await reminders.allow());
  }
  async function pick(meal: MealTime) {
    const minute = await reminders.pickTime(plan[meal].minute);
    // Choosing a time means wanting the reminder, as in a clock app.
    if (minute !== null) await change(meal, { on: true, minute });
  }
  const blocked = !allowed && mealTimes.some((meal) => plan[meal].on);
  return (
    <>
      <Handwritten>When do you eat?</Handwritten>
      <View>
        {mealTimes.map((meal, i) => {
          const { on, minute } = plan[meal];
          const time = reminders.clock(minute);
          return (
            <View
              key={meal}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                borderTopWidth: i ? 1 : 0,
                borderColor: color.line,
              }}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={mealNames[meal] + " time, " + time}
                accessibilityHint="Changes the time"
                onPress={() => void pick(meal)}
                style={({ pressed }) => ({
                  flex: 1,
                  paddingVertical: 14,
                  opacity: pressed ? 0.6 : 1,
                })}
              >
                <Text style={s.label}>{mealNames[meal]}</Text>
                <View
                  style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
                >
                  <Text
                    style={{
                      fontFamily: font.heavy,
                      fontSize: 28,
                      lineHeight: 36,
                      letterSpacing: -0.5,
                      color: on ? color.ink : color.muted,
                    }}
                  >
                    {time}
                  </Text>
                  <Icon name="Pen" size={18} tint={color.muted} />
                </View>
              </Pressable>
              <Switch
                title={mealNames[meal] + " reminder"}
                on={on}
                change={() => void change(meal, { on: !on, minute })}
              />
            </View>
          );
        })}
      </View>
      {blocked && (
        <View style={[s.card, { backgroundColor: color.honey }]}>
          <Text accessibilityRole="alert" style={s.text}>
            Notifications are off for Daily Plate, so these reminders can’t
            show.
          </Text>
          <Action
            title="Open phone settings"
            kind="light"
            onPress={reminders.openPhoneSettings}
          />
        </View>
      )}
      <Text style={s.note}>
        You won’t be reminded if you logged a meal in the two hours before.
        Eating later? Choose 30 minutes or 1 hour on the reminder.
      </Text>
      <Text style={s.note}>
        Your phone may show a reminder a little late to save battery. These
        times stay on this phone.
      </Text>
    </>
  );
}

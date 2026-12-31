import { useEffect, useReducer } from "react";
import { AppState, Pressable, Text } from "react-native";
import { localDay } from "@diary/core";
import { Icon } from "../../ui/art";
import { color, styles as s } from "../../ui/controls";
import { inUse, mealNames, nextReminder, type Reminders } from "./model";
import { minuteNow } from "./now";

/** One line on Today with the next reminder. It opens the plan of that day. */
export function NextReminder({
  reminders,
  today,
  logged,
  open,
}: {
  reminders: Reminders;
  today: string;
  /** When today's last meal was logged, in milliseconds, or 0. */
  logged: number;
  open: (day: string) => void;
}) {
  const [, refresh] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    // Time passes, and a notification can change the plan while the app is away.
    const timer = setInterval(refresh, 30000);
    const listener = AppState.addEventListener("change", refresh);
    return () => {
      clearInterval(timer);
      listener.remove();
    };
  }, []);
  const schedule = reminders.read();
  if (!inUse(schedule)) return null;
  const last = new Date(logged);
  const next = nextReminder(
    schedule,
    today,
    minuteNow(),
    localDay(last) === today ? minuteNow(last) : undefined,
  );
  const waiting = reminders.waiting();
  const text = waiting
    ? mealNames[waiting.meal] + " again at " + reminders.clock(waiting.minute)
    : next
      ? mealNames[next.meal] +
        (next.day === today ? " at " : " tomorrow at ") +
        reminders.clock(next.minute)
      : "No reminders planned";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={"Reminders: " + text}
      accessibilityHint="Changes the reminders of today or tomorrow"
      onPress={() => open(waiting || !next ? today : next.day)}
      style={({ pressed }) => ({
        minHeight: 48,
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        paddingHorizontal: 14,
        paddingVertical: 10,
        borderRadius: 10,
        backgroundColor: color.soft,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <Icon name="Bell" tint={color.green} size={20} />
      <Text style={[s.label, { flex: 1 }]}>{text}</Text>
      <Text style={[s.label, { color: color.green }]}>
        {next || waiting ? "Change" : "Plan"}
      </Text>
    </Pressable>
  );
}

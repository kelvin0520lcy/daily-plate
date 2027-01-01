import { useEffect, useReducer } from "react";
import { AppState, Pressable, Text, View } from "react-native";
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
  const allowed = reminders.allowed();
  const { next, skipped } = nextReminder(schedule, today, Date.now(), logged);
  const waiting = reminders.waiting();
  const text = !allowed
    ? "Notifications are off"
    : waiting
      ? mealNames[waiting.meal] + " again at " + reminders.clock(waiting.minute)
      : next
        ? mealNames[next.meal] +
          (next.day === today ? " at " : " tomorrow at ") +
          reminders.clock(next.minute)
        : "No reminders planned";
  const why =
    allowed && skipped
      ? mealNames[skipped.meal] +
        " at " +
        reminders.clock(skipped.minute) +
        " is skipped. You logged a meal at " +
        reminders.clock(minuteNow(new Date(logged))) +
        "."
      : "";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={"Reminders: " + text + (why && ". " + why)}
      accessibilityHint="Changes the reminders of today or tomorrow"
      onPress={() => open(waiting || skipped || !next ? today : next.day)}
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
      <View style={{ flex: 1 }}>
        <Text style={s.label}>{text}</Text>
        {!!why && <Text style={s.note}>{why}</Text>}
      </View>
      <Text style={[s.label, { color: color.green }]}>
        {!allowed ? "Fix" : next || waiting ? "Change" : "Plan"}
      </Text>
    </Pressable>
  );
}

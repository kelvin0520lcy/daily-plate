import { Pressable, Text } from "react-native";
import { Icon } from "../../ui/art";
import { color, styles as s } from "../../ui/controls";
import {
  inUse,
  mealNames,
  nextReminder,
  type Recorded,
  type Reminders,
} from "./model";
import { minuteNow } from "./now";
import { useSchedule } from "./useSchedule";

/** One line on Today with the next reminder. It opens the plan of that day. */
export function NextReminder({
  reminders,
  today,
  recorded,
  open,
}: {
  reminders: Reminders;
  today: string;
  recorded: Recorded;
  open: (day: string) => void;
}) {
  const { schedule, waiting, came } = useSchedule(reminders);
  if (!inUse(schedule)) return null;
  const allowed = reminders.allowed();
  const next = nextReminder(
    schedule,
    today,
    minuteNow(),
    recorded,
    waiting,
    came,
  );
  const text = !allowed
    ? "Notifications are off"
    : next
      ? mealNames[next.meal] +
        (next.again ? " again" : "") +
        (next.day === today ? " at " : " tomorrow at ") +
        reminders.clock(next.minute) +
        (next.at < next.minute
          ? ", " + (next.minute - next.at) + " min before"
          : "")
      : "No reminders planned";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={"Reminders: " + text}
      accessibilityHint="Changes the reminders of today or tomorrow"
      onPress={() => open(next?.day ?? today)}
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
        {!allowed ? "Fix" : next ? "Change" : "Plan"}
      </Text>
    </Pressable>
  );
}

import { useEffect, useState } from "react";
import { AppState, Pressable, Text, View } from "react-native";
import { Icon } from "../../ui/art";
import { Action, color, styles as s } from "../../ui/controls";
import { font } from "../../ui/theme";
import { Switch } from "../../ui/Toggle";
import {
  mealNames,
  type MealTime,
  mealTimes,
  type Plan,
  type Reminders,
} from "./model";

/** A time that opens the phone's own clock to change it. */
export function TimeRow({
  name,
  minute,
  on = true,
  note,
  label,
  below,
  faded = !!note,
  first,
  reminders,
  pick,
  toggle,
}: {
  name: string;
  minute: number;
  on?: boolean;
  /** Beside the name, such as "Passed". */
  note?: string;
  /** What is read out instead of the name, the time and the note. */
  label?: string;
  /** Under the time. */
  below?: string;
  faded?: boolean;
  first?: boolean;
  reminders: Reminders;
  pick: (minute: number) => void;
  toggle?: () => void;
}) {
  const time = reminders.clock(minute);
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        borderTopWidth: first ? 0 : 1,
        borderColor: color.line,
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          label ??
          name + " time, " + time + (note ? ", " + note.toLowerCase() : "")
        }
        accessibilityHint="Changes the time"
        onPress={() =>
          void reminders.pickTime(minute, name).then((chosen) => {
            if (chosen !== null) pick(chosen);
          })
        }
        style={({ pressed }) => ({
          flex: 1,
          paddingVertical: 14,
          opacity: pressed ? 0.6 : 1,
        })}
      >
        <Text style={s.label}>
          {name}
          {!!note && <Text style={s.note}>{"  " + note}</Text>}
        </Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Text
            style={{
              fontFamily: font.heavy,
              fontSize: 28,
              lineHeight: 36,
              letterSpacing: -0.5,
              color: on && !faded ? color.ink : color.muted,
            }}
          >
            {time}
          </Text>
          <Icon name="Pen" size={18} tint={color.muted} />
        </View>
        {!!below && <Text style={s.note}>{below}</Text>}
      </Pressable>
      {toggle && <Switch title={name + " reminder"} on={on} change={toggle} />}
    </View>
  );
}

/** Breakfast, lunch and dinner, each with its time and a switch. */
export function MealTimes({
  plan,
  change,
  note,
  postponed = {},
  postpone,
  usual,
  reminders,
}: {
  plan: Plan;
  change: (plan: Plan) => void;
  /** Beside a meal that is on, such as "Passed". */
  note?: (meal: MealTime) => string | undefined;
  /** The later minute of a meal that was postponed. */
  postponed?: Partial<Record<MealTime, number>>;
  /** Moves a postponed reminder, which leaves the meal time alone. */
  postpone?: (meal: MealTime, minute: number) => void;
  /** Named beside a time that differs from it. */
  usual?: Plan;
  reminders: Reminders;
}) {
  return (
    <View>
      {mealTimes.map((meal, i) => {
        const { on, minute } = plan[meal];
        const later = postponed[meal];
        if (later !== undefined) {
          const name = mealNames[meal];
          const below = "Meal at " + reminders.clock(minute);
          return (
            <TimeRow
              key={meal}
              name={name}
              first={!i}
              minute={later}
              note="Reminds again at"
              below={below}
              label={
                name +
                " reminds again at " +
                reminders.clock(later) +
                ". " +
                below
              }
              faded={false}
              reminders={reminders}
              pick={(chosen) => postpone?.(meal, chosen)}
              toggle={() =>
                change({
                  ...plan,
                  [meal]: { on: false, minute, set: Date.now() },
                })
              }
            />
          );
        }
        return (
          <TimeRow
            key={meal}
            name={mealNames[meal]}
            first={!i}
            on={on}
            minute={minute}
            note={[
              on ? note?.(meal) : undefined,
              on && usual?.[meal].on && usual[meal].minute !== minute
                ? "usually " + reminders.clock(usual[meal].minute)
                : undefined,
            ]
              .filter(Boolean)
              .join(", ")}
            faded={!!note?.(meal)}
            reminders={reminders}
            // Choosing a time means wanting the reminder, as in a clock app.
            pick={(chosen) =>
              change({
                ...plan,
                [meal]: { on: true, minute: chosen, set: Date.now() },
              })
            }
            toggle={() =>
              change({ ...plan, [meal]: { on: !on, minute, set: Date.now() } })
            }
          />
        );
      })}
    </View>
  );
}

/** Asks for permission when a reminder is first wanted, and explains a refusal. */
export function usePermission(reminders: Reminders) {
  const [allowed, setAllowed] = useState(() => reminders.allowed());
  useEffect(() => {
    // The answer can change in the phone's settings while this page is open.
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "active") setAllowed(reminders.allowed());
    });
    return () => listener.remove();
  }, [reminders]);
  return {
    async request() {
      if (!reminders.allowed()) setAllowed(await reminders.allow());
    },
    problem: !allowed && (
      <View style={[s.card, { backgroundColor: color.honey }]}>
        <Text accessibilityRole="alert" style={s.text}>
          Notifications are off for Daily Plate, so reminders can’t show.
        </Text>
        <Action
          title="Open phone settings"
          kind="light"
          onPress={reminders.openPhoneSettings}
        />
      </View>
    ),
  };
}

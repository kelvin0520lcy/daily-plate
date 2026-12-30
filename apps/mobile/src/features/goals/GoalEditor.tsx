import {
  readDecimal,
  cents,
  keys,
  currencies,
  nutrients,
  shortDay,
  type Goals,
  type Nutrient,
  type Currency,
  listed,
  amount,
} from "@diary/core";
import { useState } from "react";
import { View, Text, Pressable } from "react-native";
import { Action, Field, styles as s, color } from "../../ui/controls";
import { DayPicker } from "../../ui/DayPicker";
import { type Targets } from "../../book";

export function GoalEditor({
  initial,
  today,
  targets,
  done,
  touched,
}: {
  initial: string;
  today: string;
  targets: Targets;
  done: (day: string) => void;
  touched?: () => void;
}) {
  const [day, setDay] = useState(initial);
  const [existing] = useState(() => targets.effective(initial));
  const [history] = useState(() => targets.history());
  const [pins, setPins] = useState(existing.pins);
  const [values, setValues] = useState<Partial<Record<Nutrient, string>>>(() =>
    Object.fromEntries(keys.map((k) => [k, String(existing.targets[k] ?? "")])),
  );
  const [money, setMoney] = useState<Partial<Record<Currency, string>>>(() =>
    Object.fromEntries(
      currencies.map((c) => [
        c,
        existing.limits[c] === undefined
          ? ""
          : (existing.limits[c] / 100).toFixed(2),
      ]),
    ),
  );
  const [errors, setErrors] = useState<
    Partial<Record<Nutrient | Currency, string>>
  >({});
  const [failure, setFailure] = useState("");
  function edited(key: Nutrient | Currency) {
    setErrors({ ...errors, [key]: undefined });
    setFailure("");
    touched?.();
  }
  function submit() {
    const result: Goals = { day, targets: {}, limits: {}, pins };
    const invalid: typeof errors = {};
    for (const c of currencies) {
      if (!money[c]?.trim()) continue;
      try {
        result.limits[c] = cents(money[c]);
      } catch {
        invalid[c] = "Use an amount like 25.00.";
      }
    }
    for (const key of keys) {
      const text = values[key]?.trim();
      if (!text) continue;
      const n = readDecimal(text);
      if (n > 0 && n <= 1e10) result.targets[key] = n;
      else invalid[key] = "Use a number above 0.";
    }
    setErrors(invalid);
    if (Object.keys(invalid).length) {
      setFailure("Check the highlighted goals.");
      return;
    }
    try {
      targets.set(result);
    } catch {
      setFailure("Couldn’t save goals. Check available storage and retry.");
      return;
    }
    done(day);
  }
  return (
    <>
      <Text style={s.title}>Daily goals</Text>
      <Text style={s.note}>
        These settings apply from the date below until the next change. Leave a
        target blank to clear it.
      </Text>
      <DayPicker
        title="Effective date"
        value={day}
        today={today}
        allowFuture
        change={(next) => {
          setDay(next);
          touched?.();
        }}
      />
      {day > today && (
        <Text style={s.note}>
          Home keeps your current goals until {shortDay(day, today)}.
        </Text>
      )}
      <Text style={s.kicker}>Daily cash limits</Text>
      <View style={[s.row, { alignItems: "flex-start" }]}>
        {currencies.map((c) => (
          <Field
            numeric
            key={c}
            title={c + " limit"}
            value={money[c] ?? ""}
            placeholder="No limit"
            error={errors[c]}
            change={(v) => {
              setMoney({ ...money, [c]: v });
              edited(c);
            }}
          />
        ))}
      </View>
      <Text style={s.kicker}>Nutrient targets</Text>
      <View style={[s.row, { alignItems: "flex-start" }]}>
        {keys.map((k) => (
          <Field
            numeric
            key={k}
            title={nutrients[k].label + " (" + nutrients[k].unit + ")"}
            value={values[k] ?? ""}
            placeholder="No target"
            error={errors[k]}
            change={(v) => {
              setValues({ ...values, [k]: v });
              edited(k);
            }}
          />
        ))}
      </View>
      <Text style={s.heading}>Also show on diary</Text>
      <View style={s.row}>
        {keys.slice(2).map((k) => (
          <Pressable
            key={k}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: pins.includes(k) }}
            accessibilityLabel={nutrients[k].label}
            style={[
              s.button,
              { backgroundColor: pins.includes(k) ? color.green : "#F1E7D2" },
            ]}
            onPress={() => {
              setPins(
                pins.includes(k) ? pins.filter((p) => p !== k) : [...pins, k],
              );
              touched?.();
            }}
          >
            <Text
              style={[
                s.label,
                { color: pins.includes(k) ? "white" : color.ink },
              ]}
            >
              {nutrients[k].label}
            </Text>
          </Pressable>
        ))}
      </View>
      {!!failure && (
        <Text accessibilityRole="alert" style={{ color: color.red }}>
          {failure}
        </Text>
      )}
      <Action title="Save goals" onPress={submit} />
      {history.length > 0 && <Text style={s.heading}>Goal history</Text>}
      {history.map((g) => (
        <Text key={g.day} style={s.note}>
          From {shortDay(g.day, today)}:{" "}
          {listed(
            g.targets.energy != null &&
              amount("energy", g.targets.energy) + " kcal",
            g.targets.protein != null && g.targets.protein + " g protein",
          ) || "no calorie or protein goal"}
        </Text>
      ))}
    </>
  );
}

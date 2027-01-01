import {
  readDecimal,
  cents,
  fitAround,
  decidesTargets,
  hasTargets,
  keys,
  currencies,
  nutrients,
  shortDay,
  type Goals,
  type Nutrient,
  type Currency,
  type Values,
  listed,
  amount,
} from "@diary/core";
import { useState } from "react";
import { View, Text, Pressable } from "react-native";
import { Action, Field, styles as s, color } from "../../ui/controls";
import { Disclosure } from "../../ui/Disclosure";
import { DayPicker } from "../../ui/DayPicker";
import { type Targets } from "../../book";
import { NeedsTable } from "../profile";

const targetText = (
  goals: Goals,
  first: Values = {},
): Partial<Record<Nutrient, string>> =>
  Object.fromEntries(
    keys.map((k) => [k, String(first[k] ?? goals.targets[k] ?? "")]),
  );
const limitText = (goals: Goals): Partial<Record<Currency, string>> =>
  Object.fromEntries(
    currencies.map((c) => {
      const limit = goals.limits[c];
      return [c, limit === undefined ? "" : (limit / 100).toFixed(2)];
    }),
  );

const extras = keys.slice(2).filter((k) => k !== "carbs" && k !== "fat");

export function GoalEditor({
  initial,
  today,
  targets,
  done,
  touched,
  estimate,
  start,
  openProfile,
}: {
  /** From the saved profile. Undefined when there is none to offer. */
  estimate?: Values;
  /** Arriving from the profile. "fill" is only for someone with no goals yet. */
  start?: "review" | "fill";
  openProfile?: () => void;
  initial: string;
  today: string;
  targets: Targets;
  done: (day: string) => void;
  touched?: () => void;
}) {
  const filled = start === "fill";
  const [day, setDay] = useState(initial);
  const [existing, setExisting] = useState(() => targets.effective(initial));
  const [history] = useState(() => targets.history());
  const [pins, setPins] = useState(existing.pins);
  const [values, setValues] = useState(() =>
    targetText(existing, filled ? estimate : undefined),
  );
  const [changed, setChanged] = useState(filled);
  const [applied, setApplied] = useState(filled);
  const [money, setMoney] = useState(() => limitText(existing));
  const [errors, setErrors] = useState<
    Partial<Record<Nutrient | Currency, string>>
  >({});
  const [failure, setFailure] = useState("");
  function edited(key: Nutrient | Currency) {
    setErrors({ ...errors, [key]: undefined });
    setFailure("");
    setChanged(true);
    touched?.();
  }
  /** Shows what applies on the new date, unless that would drop an edit. */
  function changeDay(next: string) {
    setDay(next);
    touched?.();
    if (changed) return;
    const goals = targets.effective(next);
    setExisting(goals);
    setPins(goals.pins);
    setValues(targetText(goals));
    setMoney(limitText(goals));
    setErrors({});
    setFailure("");
  }
  const replaces =
    changed && existing.day !== day && history.some((g) => g.day === day);
  const empty = keys.filter(
    (k) => estimate?.[k] !== undefined && !values[k]?.trim(),
  );
  const present = keys.some(
    (k) => estimate?.[k] !== undefined && values[k]?.trim(),
  );
  function fill(chosen: Nutrient[], from = estimate) {
    const next = { ...values };
    for (const k of chosen)
      if (from?.[k] !== undefined) next[k] = String(from[k]);
    setValues(next);
    setErrors({});
    setFailure("");
    setChanged(true);
    setApplied(true);
    touched?.();
  }
  function fillAround() {
    const own: Values = {};
    for (const k of keys) {
      const n = readDecimal(values[k]?.trim() ?? "");
      if (n > 0) own[k] = n;
    }
    fill(empty, estimate && fitAround(estimate, own));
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
    // Blank from the start means only a cash limit was wanted.
    if (!hasTargets(result) && history.some(decidesTargets))
      result.cleared = true;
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
      <Text style={s.note}>
        These settings apply from the date below until the next change. Days
        before your first goals use them too. Leave a target blank to clear it.
      </Text>
      {estimate && !applied && (
        <Disclosure
          title="Estimate from your profile"
          initiallyOpen={start === "review" || !present}
        >
          <NeedsTable estimate={estimate} current={existing.targets} />
          {present && empty.length > 0 && (
            <Action title="Fill empty goals only" onPress={fillAround} />
          )}
          <Action
            title={present ? "Replace with estimates" : "Fill in estimates"}
            kind={present ? "light" : "primary"}
            onPress={() => fill(keys)}
          />
          <Text style={s.note}>Nothing changes until you save.</Text>
        </Disclosure>
      )}
      {estimate && applied && (
        <Text accessibilityLiveRegion="polite" style={s.note}>
          Filled in from your profile. Change anything you like, then save.
        </Text>
      )}
      {!estimate && openProfile && !changed && (
        <Action
          title="Estimate from my details"
          kind="light"
          onPress={openProfile}
        />
      )}
      <DayPicker
        title="Effective date"
        value={day}
        today={today}
        allowFuture
        change={changeDay}
      />
      {replaces && (
        <Text accessibilityLiveRegion="polite" style={s.note}>
          Saving replaces the goals you already set from {shortDay(day, today)}.
        </Text>
      )}
      {day > today && history.some((g) => g.day <= today && hasTargets(g)) && (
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
        {/* Carbs and fat are always there. */}
        {extras.map((k) => (
          <Pressable
            key={k}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: pins.includes(k) }}
            accessibilityLabel={nutrients[k].label}
            style={[
              s.button,
              { backgroundColor: pins.includes(k) ? color.green : color.soft },
            ]}
            onPress={() => {
              setPins(
                pins.includes(k) ? pins.filter((p) => p !== k) : [...pins, k],
              );
              setChanged(true);
              touched?.();
            }}
          >
            <Text
              style={[
                s.label,
                { color: pins.includes(k) ? color.paper : color.green },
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

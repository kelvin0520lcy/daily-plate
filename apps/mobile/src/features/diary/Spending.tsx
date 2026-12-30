import { Text, View } from "react-native";
import {
  currencies,
  type Goals,
  money,
  remaining,
  spending,
} from "@diary/core";
import { color, styles as s } from "../../ui/controls";
import { GoalTrack } from "../../ui/GoalTrack";
import type { Meal } from "./model";

/** What the day cost against each daily limit. Unknown prices stay visible. */
export function Spending({ meals, goals }: { meals: Meal[]; goals: Goals }) {
  const cash = spending(meals.map((m) => m.purchase));
  const unknown = !meals.length || cash.missing === meals.length;
  const shown = currencies.filter(
    (c) => goals.limits[c] !== undefined || cash[c] > 0,
  );
  const notes = [
    ...currencies.map(
      (c) =>
        !!cash.estimated[c] &&
        money(cash[c] - cash.estimated[c], c) +
          " paid and " +
          money(cash.estimated[c], c) +
          " estimated.",
    ),
    !!cash.missing &&
      cash.missing +
        (cash.missing === 1
          ? " meal has no price and isn’t counted."
          : " meals have no price and aren’t counted."),
    !!cash.prepaid &&
      cash.prepaid + (cash.prepaid === 1 ? " meal" : " meals") + " prepaid.",
  ].filter((note) => !!note);
  if (!shown.length && !notes.length) return null;
  return (
    <View style={{ gap: 2, paddingBottom: 6 }}>
      {shown.map((c) => {
        const limit = goals.limits[c];
        const left = remaining(cash, c, limit);
        const spent =
          unknown && meals.length ? "No price yet" : money(cash[c], c);
        return (
          <View key={c}>
            <View style={[s.row, { justifyContent: "space-between" }]}>
              <Text style={s.note}>
                <Text style={s.label}>
                  {(cash.estimated[c] ? "About " : "") + spent}
                </Text>
                {limit === undefined ? " spent" : " of " + money(limit, c)}
              </Text>
              {left !== null && (
                <Text style={[s.note, left < 0 && { color: color.red }]}>
                  {money(Math.abs(left), c)} {left < 0 ? "over" : "left"}
                </Text>
              )}
            </View>
            {!!limit && !unknown && (
              <GoalTrack
                label={"Spending in " + c}
                value={cash[c]}
                target={limit}
                limit
              />
            )}
          </View>
        );
      })}
      {notes.length > 0 && <Text style={s.note}>{notes.join(" ")}</Text>}
    </View>
  );
}

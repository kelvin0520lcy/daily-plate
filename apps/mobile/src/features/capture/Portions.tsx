import { StudyComparison } from "./StudyComparison";
import { ServingPicker } from "./ServingPicker";
import { personalAmounts } from "./personalAmounts";
import { PortionGuide } from "./PortionGuide";
import { packGrams, reviewPlate } from "./review";
import {
  readDecimal,
  display,
  nutrients,
  estimatePrice,
  price as displayPrice,
  scale,
  totals,
  cents,
  type Food,
  type Order,
} from "@diary/core";
import { studyFood } from "./study";
import { distribute, fraction } from "./measurement";
import { useState } from "react";
import { View, Text } from "react-native";
import { shortName } from "../catalogue/model";
import { styles as s, Action, color, Field } from "../../ui/controls";

export type ApplyMeal = (
  foods: Food[],
  price: string,
  edit: boolean,
  dish?: string,
  photo?: string,
) => void;
export function Portions({
  orders = [],
  dish,
  portion = "",
  details,
  uncertain = [],
  foods,
  apply,
  cloud,
  cost,
  price,
}: {
  orders?: Order[];
  dish: string;
  portion?: string;
  details: string[];
  uncertain?: boolean[];
  foods: Food[];
  apply: ApplyMeal;
  cloud: boolean;
  cost: string;
  price: (text: string) => void;
}) {
  const initial = () =>
    foods.map((f, i) => ({
      food: f,
      detail: details[i],
      uncertain: uncertain[i],
      grams: String(f.amount),
    }));
  const [rows, set] = useState(initial);
  const list = rows.map((r) => ({
    ...r.food,
    amount: readDecimal(r.grams),
  }));
  const invalid = list.some((f) => !(f.amount > 0 && f.amount <= 10000));
  const [weight, weigh] = useState<string | null>(null);
  const study = studyFood(dish);
  const [compare, showComparison] = useState(false);
  const total = (values: number[]) =>
    Math.round(values.reduce((a, b) => a + b, 0) * 100) / 100;
  const current = total(list.map((f) => f.amount));
  const base = total(rows.map((r) => r.food.amount));
  const target = study
    ? distribute([study.basis], weight || String(current))?.[0]
    : undefined;
  const weights = distribute(
    list.map((f) => f.amount),
    weight ?? "",
  );
  const known = list.filter((f) => Object.keys(f.values).length);
  const t = totals(invalid ? [] : known.map(scale));
  const complete = !invalid && known.length === list.length;
  const pack = cloud && foods.length === 1 ? packGrams(portion) : undefined;
  const warnings = cloud && !invalid ? reviewPlate(list, dish) : [];
  const saved =
    cloud &&
    !pack &&
    !warnings.length &&
    !rows.some((r) => r.uncertain) &&
    rows.length === foods.length &&
    list.every((f, i) => f.amount === foods[i]!.amount)
      ? personalAmounts(dish, foods, orders)
      : undefined;
  const checks = rows.filter((r) => r.uncertain).map((r) => shortName(r.food));
  if (checks.length)
    warnings.push(
      "Check " +
        checks.join(", ") +
        " before saving. Identification is uncertain.",
    );
  let validPrice = true;
  if (cost.trim())
    try {
      cents(cost);
    } catch {
      validPrice = false;
    }
  return (
    <>
      <View
        style={{
          gap: 5,
          backgroundColor: color.green,
          padding: 15,
          borderRadius: 6,
        }}
      >
        <Text style={[s.heading, { color: color.paper }]}>
          {display(t.energy.value)} kcal / {display(t.protein.value)} g protein
        </Text>
        {!invalid && (
          <Text style={[s.text, { color: color.paper }]}>
            {t.carbs.known === list.length ? display(t.carbs.value) : "—"} g
            carbs · {t.fat.known === list.length ? display(t.fat.value) : "—"} g
            fat
          </Text>
        )}
        {!invalid && (
          <Text style={[s.note, { color: color.paper }]}>
            {(["sodium", "fibre", "sugar", "saturatedFat"] as const)
              .map((k) =>
                t[k].known
                  ? nutrients[k].label +
                    " " +
                    display(t[k].value) +
                    " " +
                    nutrients[k].unit +
                    (t[k].known !== list.length ? " (partial)" : "")
                  : "",
              )
              .filter(Boolean)
              .join(" · ")}
          </Text>
        )}
        <Text style={[s.note, { color: color.paper }]}>
          {!complete ||
          t.energy.known !== list.length ||
          t.protein.known !== list.length
            ? "Partial totals · check missing values"
            : cloud
              ? "Estimated serving · adjust only if needed"
              : "Typical portions · not measured from the photo"}
        </Text>
      </View>
      <Text accessibilityLiveRegion="polite" style={s.number}>
        {invalid
          ? "Check portions"
          : "About " +
            Math.round(list.reduce((sum, f) => sum + f.amount, 0)) +
            " g in total"}
      </Text>
      {warnings.map((text) => (
        <Text
          key={text}
          accessibilityRole="alert"
          style={[s.note, { color: color.red }]}
        >
          {text}
        </Text>
      ))}
      {pack !== undefined && weight === null && list[0]?.amount !== pack && (
        <>
          <Text style={s.note}>
            Check the wrapper first. Use this only if you ate the entire pack.
          </Text>
          <Action
            kind="light"
            title={"Use pack weight · " + pack + " g"}
            onPress={() =>
              set(
                rows.map((row) => ({
                  ...row,
                  food: { ...row.food, amount: pack },
                  grams: String(pack),
                })),
              )
            }
          />
        </>
      )}
      {weight === null && (
        <>
          {saved && (
            <>
              <Text style={s.note}>
                Same order as your saved meal? Reuse its ingredient weights and
                keep today's nutrition estimates.
              </Text>
              <Action
                title={
                  "Use saved portions · " +
                  Math.round(saved.reduce((a, b) => a + b, 0)) +
                  " g"
                }
                kind="light"
                onPress={() =>
                  set(
                    rows.map((r, i) => ({
                      ...r,
                      food: { ...r.food, amount: saved[i]! },
                      grams: String(saved[i]!),
                    })),
                  )
                }
              />
            </>
          )}
          <ServingPicker
            base={rows.map((r) => r.food.amount)}
            current={list.map((f) => f.amount)}
            choose={(amounts) =>
              set(rows.map((r, i) => ({ ...r, grams: String(amounts[i]!) })))
            }
          />
        </>
      )}
      {weight === null ? (
        <Action title="Weigh meal" kind="light" onPress={() => weigh("")} />
      ) : (
        <>
          <Text style={s.note}>
            Exclude the container and leftovers. This scales all ingredients in
            their current proportions. Their ratios remain estimates.
          </Text>
          <Field title="Net weight (g)" numeric value={weight} change={weigh} />
          {!!weight && !weights && (
            <Text style={s.note}>
              Check each portion and use up to 10,000 g with at most two decimal
              places.
            </Text>
          )}
          <View style={s.row}>
            <Action
              title="Apply weight"
              disabled={!weights}
              onPress={() => {
                if (!weights) return;
                set(
                  rows.map((row, i) => ({
                    ...row,
                    food: { ...row.food, amount: weights[i]! },
                    grams: String(weights[i]!),
                  })),
                );
                weigh(null);
              }}
            />
            <Action title="Cancel" kind="light" onPress={() => weigh(null)} />
          </View>
        </>
      )}
      {study && !(rows.length === 1 && rows[0]?.food.name === study.name) && (
        <>
          {weight === null && (
            <Action
              title={
                compare ? "Hide Singapore recipe" : "Compare Singapore recipe"
              }
              kind="light"
              disabled={invalid && !compare}
              onPress={() => showComparison(!compare)}
            />
          )}
          {(weight !== null || compare) && (
            <StudyComparison
              study={study}
              target={target}
              apply={(amount) => {
                set([
                  {
                    uncertain: undefined,
                    food: {
                      ...study,
                      amount:
                        weight || base > 10000 || base <= 0 ? amount : base,
                    },
                    detail:
                      "Scaled from Yeo et al. (2021) · See Settings for source. Undo portions restores the ingredients.",
                    grams: String(amount),
                  },
                ]);
                weigh(null);
                showComparison(false);
              }}
            />
          )}
        </>
      )}
      {rows.map(({ food, grams, detail }, i) => {
        const scaled =
          !invalid && Object.keys(food.values).length
            ? scale(list[i]!).scaled
            : undefined;
        const label = shortName(food);
        const change = (v: string) =>
          set(
            rows.map((r, j) =>
              j === i
                ? {
                    ...r,
                    grams: v,
                    food:
                      readDecimal(v) > 0 && readDecimal(v) <= 10000
                        ? { ...r.food, amount: readDecimal(v) }
                        : r.food,
                  }
                : r,
            ),
          );
        return (
          <View key={i} style={s.rule}>
            <Text style={s.number}>{label}</Text>
            {scaled && (
              <Text style={s.label}>
                {display(scaled.energy ?? null)} kcal ·{" "}
                {display(scaled.protein ?? null)} g protein
              </Text>
            )}
            {!!detail && <Text style={s.note}>{detail}</Text>}
            <PortionGuide food={food} label={label} choose={change} />
            <View style={s.row}>
              <Field
                numeric
                title="Grams"
                label={label + " grams"}
                value={grams}
                change={change}
              />
              <Action
                kind="light"
                title="Half"
                label={"Half " + label}
                disabled={invalid || !fraction([list[i]!.amount], 0.5)}
                onPress={() =>
                  change(String(fraction([list[i]!.amount], 0.5)![0]))
                }
              />
              {rows.length > 1 && (
                <Action
                  title="Remove"
                  label={"Remove " + label}
                  kind="light"
                  onPress={() => set(rows.filter((_, j) => j !== i))}
                />
              )}
            </View>
          </View>
        );
      })}
      <View style={s.row}>
        <Field
          title="Price (S$) · optional"
          label="Meal price"
          numeric
          value={cost}
          change={price}
        />
        <Action
          kind="light"
          title="Undo portions"
          onPress={() => {
            set(initial());
            showComparison(false);
            weigh(null);
          }}
        />
      </View>
      {!cost.trim() && (
        <Text style={s.note}>
          {displayPrice(estimatePrice([dish, ...list.map((f) => f.name)]))} if
          blank · enter 0 for free
        </Text>
      )}
      {!validPrice && <Text style={s.note}>Use a price like 5.50.</Text>}
      <Action
        title="Confirm meal"
        disabled={!complete || !validPrice || weight !== null}
        onPress={() => apply(list, cost, false, dish)}
      />
      <Action
        title="Edit ingredients & payment"
        kind="light"
        disabled={invalid || weight !== null}
        onPress={() => apply(list, cost, true, dish)}
      />
    </>
  );
}

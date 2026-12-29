import { BrothPicker } from "./BrothPicker";
import { brothAmount, isBroth, type Share } from "./broth";
import { Disclosure } from "../../ui/Disclosure";
import { PhotoReview, type Corrections, type Point } from "./PhotoReview";
import { StudyComparison } from "./StudyComparison";
import { ServingPicker } from "./ServingPicker";
import {
  personalAmounts,
  usualAmounts,
  type PreviousPlate,
} from "./personalAmounts";
import { IngredientRow } from "./IngredientRow";
import { packGrams, reviewPlate, sandwichPair } from "./review";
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
import { satayOffer } from "./malaysian";
import { studyFood } from "./study";
import { distribute } from "./measurement";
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
  labels?: { point: NonNullable<Point> | null; uncertain: boolean }[],
) => void;
export function Portions({
  reviewOptions,
  changeDish,
  photo,
  history = [],
  points = [],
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
  reviewOptions?: React.ReactNode;
  changeDish?: React.ReactNode;
  photo?: string;
  history?: PreviousPlate[];
  points?: Point[];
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
      id: i,
      food: f,
      detail: details[i],
      uncertain: uncertain[i],
      grams: String(f.amount),
    }));
  const [served, setServed] = useState(initial);
  const [share, chooseShare] = useState<Share>(1);
  const liquids = served.filter((r) => isBroth(r.food.name));
  const broth =
    cloud && served.length > 1 && liquids.length === 1 ? liquids[0] : undefined;
  const liquidGrams = broth ? readDecimal(broth.grams) : 0;
  // Preserve the served quantity separately so changing fractions or tapping
  // Half twice never compounds. Omitted broth must not persist a label.
  const rows = served.flatMap((r) => {
    if (r !== broth || share === 1) return [r];
    if (!share) return [];
    return [{ ...r, grams: String(brothAmount(liquidGrams, share)) }];
  });
  function replacePortions(next: typeof served) {
    setServed(next);
    chooseShare(1);
  }
  const [editing, edit] = useState<number | null>(
    foods.length === 1 ? 0 : null,
  );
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
  const pair =
    cloud &&
    sandwichPair(portion) &&
    rows.length === foods.length &&
    rows.every((r, i) => r.id === i && r.food.amount === foods[i]!.amount);
  const pack = cloud && foods.length === 1 ? packGrams(portion) : undefined;
  const warnings = cloud && !invalid ? reviewPlate(list, dish) : [];
  const eligible =
    !pack &&
    !warnings.length &&
    !rows.some((r) => r.uncertain) &&
    rows.length === foods.length &&
    list.every((f, i) => f.amount === foods[i]!.amount);
  const satay =
    cloud &&
    !invalid &&
    weight === null &&
    rows.length === foods.length &&
    rows.every(
      (r, i) =>
        r.id === i &&
        r.food === foods[i] &&
        list[i]?.amount === foods[i]?.amount,
    )
      ? satayOffer(dish, portion, foods)
      : undefined;
  const order =
    eligible && cloud ? personalAmounts(dish, foods, orders) : undefined;
  const saved =
    order ?? (eligible ? usualAmounts(dish, foods, history) : undefined);
  const checks = rows.filter((r) => r.uncertain).map((r) => shortName(r.food));
  if (checks.length)
    warnings.push(
      "Check " +
        checks.join(", ") +
        " before saving. Identification is uncertain.",
    );
  if ((t.sodium.value ?? 0) >= 1000) {
    const top = known
      .map((f) => ({ name: shortName(f), mg: scale(f).scaled.sodium ?? 0 }))
      .sort((a, b) => b.mg - a.mg)[0]!;
    warnings.push(
      "Estimated sodium · " +
        (t.sodium.known < list.length ? "partial · " : "") +
        Math.round(t.sodium.value! / 20) +
        "% of the adult daily limit (2,000 mg). Largest source: " +
        top.name +
        " (" +
        Math.round(top.mg) +
        " mg). Check serving size and sodium per serving on the label. Edit ingredients to correct it.",
    );
  }
  let validPrice = true;
  if (cost.trim())
    try {
      cents(cost);
    } catch {
      validPrice = false;
    }
  const [custom, correct] = useState<Corrections>({});
  const submit = (edit: boolean) =>
    apply(
      list,
      cost,
      edit,
      dish,
      undefined,
      photo && rows.length <= 8
        ? rows.map(({ id, uncertain }) => ({
            point:
              (Object.hasOwn(custom, id) ? custom[id] : points[id]) ?? null,
            uncertain: !!uncertain,
          }))
        : undefined,
    );
  const summaryColor = photo ? color.ink : color.paper;
  return (
    <>
      {photo && (
        <PhotoReview
          photo={photo}
          custom={custom}
          correct={correct}
          rows={
            invalid
              ? []
              : rows.map((row, i) => ({
                  ...row,
                  point: points[row.id],
                  food: list[i]!,
                }))
          }
        />
      )}
      <View
        style={{
          gap: 5,
          backgroundColor: photo ? "transparent" : color.green,
          padding: photo ? 0 : 15,
          borderRadius: 19,
          borderBottomLeftRadius: 4,
        }}
      >
        {pair && (
          <Text style={s.kicker}>
            {current === base
              ? "Serving · 2 sandwiches"
              : current === Math.round(base * 50) / 100
                ? "Serving · 1 of 2 sandwiches"
                : "Adjusted from 2 sandwiches"}
          </Text>
        )}
        <Text style={[s.heading, { color: summaryColor }]}>
          {display(t.energy.value)} kcal / {display(t.protein.value)} g protein
        </Text>
        {!invalid && (
          <Text style={[s.text, { color: summaryColor }]}>
            {t.carbs.known === list.length ? display(t.carbs.value) : "—"} g
            carbs · {t.fat.known === list.length ? display(t.fat.value) : "—"} g
            fat
          </Text>
        )}
        {!invalid && (
          <Text style={[s.note, { color: summaryColor }]}>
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
        <Text style={[s.note, { color: summaryColor }]}>
          {!complete ||
          t.energy.known !== list.length ||
          t.protein.known !== list.length
            ? "Partial totals · check missing values"
            : cloud
              ? "Estimated serving"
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
      {reviewOptions}
      {warnings.map((text) => (
        <Text
          key={text}
          accessibilityRole="alert"
          style={[s.note, { color: color.red }]}
        >
          {text}
        </Text>
      ))}
      {satay && (
        <>
          <Text style={s.note}>
            Chicken satay? Check the count. MyFCD estimates 15 g per stick.
            Check sauce and rice separately.
          </Text>
          <Action
            kind="light"
            title={
              satay.count +
              " chicken " +
              (satay.count === 1 ? "stick" : "sticks") +
              " · " +
              satay.food.amount +
              " g"
            }
            onPress={() => {
              replacePortions(
                rows.map((r, i) =>
                  i === satay.index
                    ? {
                        ...r,
                        food: satay.food,
                        grams: String(satay.food.amount),
                        detail:
                          "Chicken satay · Malaysian reference without sauce",
                        uncertain: false,
                      }
                    : r,
                ),
              );
            }}
          />
        </>
      )}
      {pack !== undefined && weight === null && list[0]?.amount !== pack && (
        <>
          <Text style={s.note}>
            Check the wrapper first. Use this only if you ate the entire pack.
          </Text>
          <Action
            kind="light"
            title={"Use pack weight · " + pack + " g"}
            onPress={() =>
              replacePortions(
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
                {order
                  ? "Same order as your saved meal? Reuse its ingredient weights and keep today's nutrition estimates."
                  : "Similar portions in recent photo meals. Use their typical weights only if this serving looks the same."}
              </Text>
              <Action
                title={
                  (order ? "Use saved portions · " : "Use usual portions · ") +
                  Math.round(saved.reduce((a, b) => a + b, 0)) +
                  " g"
                }
                kind="light"
                onPress={() =>
                  replacePortions(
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
            pair={pair}
            base={served.map((r) => r.food.amount)}
            current={served.map((r) => readDecimal(r.grams))}
            choose={(amounts) =>
              setServed(
                served.map((r, i) => ({ ...r, grams: String(amounts[i]!) })),
              )
            }
          />
          {broth && !invalid && liquidGrams > 0 && (
            <BrothPicker
              grams={liquidGrams}
              share={share}
              choose={(value) => {
                edit(null);
                chooseShare(value);
              }}
            />
          )}
        </>
      )}
      <Disclosure
        title="Adjust ingredients & price"
        initiallyOpen={foods.length === 1}
        required={!validPrice || invalid || weight !== null}
      >
        {weight === null && changeDish}
        {weight === null ? (
          <Action title="Weigh meal" kind="light" onPress={() => weigh("")} />
        ) : (
          <>
            <Text style={s.note}>
              Exclude the container and leftovers. This scales all ingredients
              in their current proportions. Their ratios remain estimates.
            </Text>
            <Field
              title="Net weight (g)"
              numeric
              value={weight}
              change={weigh}
            />
            {!!weight && !weights && (
              <Text style={s.note}>
                Check each portion and use up to 10,000 g with at most two
                decimal places.
              </Text>
            )}
            <View style={s.row}>
              <Action
                title="Apply weight"
                disabled={!weights}
                onPress={() => {
                  if (!weights) return;
                  replacePortions(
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
                  edit(0);
                  replacePortions([
                    {
                      id: -1,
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
        <View style={{ gap: 8 }}>
          <View
            style={{
              borderRadius: 16,
              overflow: "hidden",
              borderColor: color.line,
              borderWidth: 1,
            }}
          >
            {rows.map(({ food, grams, detail }, i) => {
              const change = (v: string) => {
                const id = rows[i]!.id;
                if (id === broth?.id) chooseShare(1);
                setServed(
                  served.map((r) =>
                    r.id === id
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
              };
              return (
                <IngredientRow
                  key={i + "-" + food.name}
                  food={food}
                  grams={grams}
                  detail={detail}
                  open={editing === i}
                  toggle={() => edit(editing === i ? null : i)}
                  change={change}
                  remove={
                    rows.length > 1
                      ? () => {
                          const remaining = served.filter(
                            (r) => r.id !== rows[i]!.id,
                          );
                          // With no solids left the broth picker disappears.
                          // Keep its consumed grams when returning to a single serving.
                          if (
                            remaining.length === 1 &&
                            remaining[0] === broth
                          ) {
                            replacePortions(
                              rows.filter((row) => row.id === broth?.id),
                            );
                          } else {
                            if (rows[i]!.id === broth?.id) chooseShare(1);
                            setServed(remaining);
                          }
                          edit(null);
                        }
                      : undefined
                  }
                />
              );
            })}
          </View>
        </View>
        <View style={s.row}>
          <Field
            title="Price (S$) · 0 for free"
            label="Meal price"
            numeric
            value={cost}
            change={price}
          />
          <Action
            kind="light"
            title="Undo portions"
            onPress={() => {
              replacePortions(initial());
              edit(foods.length === 1 ? 0 : null);
              showComparison(false);
              weigh(null);
            }}
          />
        </View>
        <Action
          title="Edit ingredients & payment"
          kind="light"
          disabled={invalid || weight !== null}
          onPress={() => submit(true)}
        />
      </Disclosure>
      {cost.trim() && validPrice ? (
        <Text style={s.note}>
          Meal price · S${(cents(cost) / 100).toFixed(2)}
        </Text>
      ) : null}
      {!cost.trim() && (
        <Text style={s.note}>
          {displayPrice(estimatePrice([dish, ...list.map((f) => f.name)]))} ·
          estimated price
        </Text>
      )}
      {!validPrice && <Text style={s.note}>Use a price like 5.50.</Text>}
      <Action
        title="Confirm meal"
        disabled={!complete || !validPrice || weight !== null}
        onPress={() => submit(false)}
      />
    </>
  );
}

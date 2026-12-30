import { BrothPicker } from "./BrothPicker";
import { brothAmount, isBroth, type Share } from "../estimation/broth";
import { Disclosure } from "../../../ui/Disclosure";
import { PhotoReview } from "./PhotoReview";
import { StudyComparison } from "./StudyComparison";
import { ServingPicker } from "./ServingPicker";
import {
  personalAmounts,
  usualAmounts,
  type PreviousPlate,
} from "../estimation/personalAmounts";
import { IngredientRow } from "./IngredientRow";
import { packGrams, reviewPlate, sandwichPair } from "../estimation/checks";
import {
  readDecimal,
  massError,
  percentOf,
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
import { satayOffer } from "../estimation/satay";
import { distribute } from "../estimation/measurement";
import { useState } from "react";
import { View, Text } from "react-native";
import {
  shortName,
  studyFood,
  recipeNote,
  friedCuts,
} from "../../catalogue/model";
import { styles as s, Action, color, Field } from "../../../ui/controls";

export type ApplyMeal = (
  foods: Food[],
  price: string | null,
  edit: boolean,
  dish?: string,
  photo?: string,
  labels?: { point: null; uncertain: boolean }[],
) => void;
export function Portions({
  sodiumLimit,
  reviewOptions,
  changeDish,
  photo,
  history = [],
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
  sodiumLimit?: number;
  reviewOptions?: (studySelected: boolean) => React.ReactNode;
  changeDish?: React.ReactNode;
  photo?: string;
  history?: PreviousPlate[];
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
  const [previous, rememberPortions] = useState<{
    served: typeof served;
    share: Share;
  }>();
  const [unknownPrice, excludePrice] = useState(false);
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
  const warnings = !invalid ? reviewPlate(list, dish) : [];
  const impossible = list.find((item) => massError(item.basis, item.values));
  if (impossible)
    warnings.push(
      impossible.name +
        " · " +
        massError(impossible.basis, impossible.values) +
        " Edit the label before saving.",
    );
  const limit = sodiumLimit && sodiumLimit > 0 ? sodiumLimit : 2000;
  const usingStudy =
    !!study && rows.length === 1 && rows[0]?.food.name === study.name;
  const localRecipe =
    !cloud &&
    !usingStudy &&
    foods.length > 1 &&
    !orders.some((o) => o.title.toLowerCase() === dish.trim().toLowerCase());
  if (localRecipe) warnings.push(recipeNote(dish));
  // Only offer a replacement for one unambiguous chicken entry. Keep
  // sauces, other edits and the chosen broth fraction intact.
  const chicken = served.filter(
    (row) =>
      !row.food.batch &&
      !row.food.barcode &&
      /^(?:crispy |breaded )?fried chicken(?: · MyFCD)?$|^ayam goreng$/i.test(
        row.food.name.trim(),
      ),
  );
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
  if ((t.sodium.value ?? 0) >= limit / 2) {
    const top = known
      .map((f) => ({ name: shortName(f), mg: scale(f).scaled.sodium ?? 0 }))
      .sort((a, b) => b.mg - a.mg)[0]!;
    warnings.push(
      "Estimated sodium · " +
        (t.sodium.known < list.length ? "partial · " : "") +
        percentOf(t.sodium.value!, limit) +
        (sodiumLimit
          ? "% of your daily limit (" + display(limit) + " mg). "
          : "% of the adult daily limit (2,000 mg). ") +
        (usingStudy
          ? "Scaled from one published serving."
          : "Largest source · " +
            top.name +
            " (" +
            Math.round(top.mg) +
            " mg). Check the portion and preparation."),
    );
  }
  let validPrice = true;
  if (!unknownPrice && cost.trim())
    try {
      cents(cost);
    } catch {
      validPrice = false;
    }
  const submit = (edit: boolean) =>
    apply(
      list,
      unknownPrice ? null : cost,
      edit,
      dish,
      undefined,
      photo && rows.length <= 8
        ? rows.map(({ uncertain }) => ({ point: null, uncertain: !!uncertain }))
        : undefined,
    );
  const comparison =
    study && !usingStudy && !invalid ? (
      <StudyComparison
        study={study}
        current={list}
        target={target}
        apply={(amount) => {
          rememberPortions({ served, share });
          edit(0);
          replacePortions([
            {
              id: -1,
              uncertain: undefined,
              food: {
                ...study,
                amount: weight || base > 10000 || base <= 0 ? amount : base,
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
    ) : null;
  const summaryColor = photo ? color.ink : color.paper;
  const weightLabel = (
    <Text accessibilityLiveRegion="polite" style={s.number}>
      {invalid
        ? "Check portions"
        : "About " + Math.round(current) + " g in total"}
    </Text>
  );
  const headline = (
    <>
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
        {display(t.energy.value)} kcal{photo ? "\n" : " / "}
        {display(t.protein.value)} g protein
      </Text>
    </>
  );
  return (
    <>
      {photo && (
        <PhotoReview
          photo={photo}
          rows={rows.map(({ id, uncertain }, i) => ({
            id,
            uncertain,
            food: list[i]!,
          }))}
        >
          {headline}
          {weightLabel}
        </PhotoReview>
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
        {!photo && headline}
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
      {!photo && weightLabel}
      {usingStudy && previous && (
        <>
          <Text style={s.note}>Singapore study · whole dish</Text>
          <Action
            title="Return to ingredients"
            kind="light"
            onPress={() => {
              setServed(previous.served);
              chooseShare(previous.share);
              rememberPortions(undefined);
              edit(null);
              weigh(null);
            }}
          />
        </>
      )}
      {reviewOptions?.(!!previous && usingStudy)}
      {warnings.map((text) => (
        <Text
          key={text}
          accessibilityRole="alert"
          style={[s.note, { color: color.red }]}
        >
          {text}
        </Text>
      ))}
      {localRecipe && weight === null && comparison}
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
          {chicken.length === 1 && !invalid && pack === undefined && (
            <Disclosure title="One piece of fried chicken?">
              <Text style={s.note}>
                Edible weight without bone, from the Indonesian photo atlas.
                Nutrition per gram stays the same.
              </Text>
              <View style={[s.row, { flexWrap: "wrap" }]}>
                {friedCuts.map(([cut, grams]) => (
                  <Action
                    key={cut}
                    title={cut + " · " + grams + " g"}
                    kind="light"
                    onPress={() =>
                      setServed(
                        served.map((row) =>
                          row === chicken[0]
                            ? {
                                ...row,
                                food: { ...row.food, amount: grams },
                                grams: String(grams),
                              }
                            : row,
                        ),
                      )
                    }
                  />
                ))}
              </View>
            </Disclosure>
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
        {study && !usingStudy && (!localRecipe || weight !== null) && (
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
            {(weight !== null || compare) && comparison}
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
            value={unknownPrice ? "" : cost}
            change={(v) => {
              excludePrice(false);
              price(v);
            }}
          />
          <Action
            kind="light"
            title="Undo portions"
            onPress={() => {
              rememberPortions(undefined);
              replacePortions(initial());
              edit(foods.length === 1 ? 0 : null);
              showComparison(false);
              weigh(null);
            }}
          />
        </View>
        <Action
          title={unknownPrice ? "Price unknown ✓" : "Price unknown"}
          kind="light"
          onPress={() => excludePrice(!unknownPrice)}
        />
        <Action
          title="Edit ingredients & payment"
          kind="light"
          disabled={invalid || weight !== null}
          onPress={() => submit(true)}
        />
      </Disclosure>
      {unknownPrice ? (
        <Text style={s.note}>Price unknown · excluded from spending</Text>
      ) : cost.trim() && validPrice ? (
        <Text style={s.note}>
          Meal price · S${(cents(cost) / 100).toFixed(2)}
        </Text>
      ) : null}
      {!unknownPrice && !cost.trim() && (
        <Text style={s.note}>
          {displayPrice(estimatePrice([dish, ...list.map((f) => f.name)]))} ·
          estimated price
        </Text>
      )}
      {!validPrice && <Text style={s.note}>Use a price like 5.50.</Text>}
      <Action
        title="Confirm meal"
        disabled={!!impossible || !complete || !validPrice || weight !== null}
        onPress={() => submit(false)}
      />
    </>
  );
}

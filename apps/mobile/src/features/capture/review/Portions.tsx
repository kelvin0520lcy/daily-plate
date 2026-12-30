import { useState } from "react";
import { Text, View } from "react-native";
import {
  amount,
  cents,
  display,
  estimatePrice,
  type Food,
  massError,
  money,
  type Order,
  readable,
  readDecimal,
  scale,
  totals,
} from "@diary/core";
import { PinnedAction } from "../../../ui/ActionBar";
import { Disclosure } from "../../../ui/Disclosure";
import { Action, color, Field, styles as s } from "../../../ui/controls";
import { studyFood } from "../../catalogue/model";
import { brothAmount, isBroth, type Share } from "../estimation/broth";
import { packGrams, sandwichPair } from "../estimation/checks";
import { distribute } from "../estimation/measurement";
import {
  personalAmounts,
  type PreviousPlate,
  usualAmounts,
} from "../estimation/personalAmounts";
import { satayOffer } from "../estimation/satay";
import {
  plateProblems,
  sodiumWarning,
  uncertainRows,
} from "../estimation/warnings";
import { BrothPicker } from "./BrothPicker";
import { IngredientRow } from "./IngredientRow";
import { IngredientTable } from "./IngredientTable";
import { MarkedPhoto } from "./MarkedPhoto";
import type { Point } from "./markers";
import { PlatePhoto } from "./PhotoReview";
import { MinorNutrients, PlateTotals } from "./PlateTotals";
import {
  FriedChickenCuts,
  PackOffer,
  SatayOffer,
  SavedPortionOffer,
} from "./PortionOffers";
import { ServingPicker } from "./ServingPicker";
import { StudyComparison } from "./StudyComparison";
import { WeighMeal } from "./WeighMeal";

export type ApplyMeal = (
  foods: Food[],
  price: string | null,
  edit: boolean,
  dish?: string,
  photo?: string,
  labels?: { point: Point | null; uncertain: boolean }[],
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
  points = [],
  photoBar,
  header,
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
  /** Where each food sits on the photo, in the order of `foods`. */
  points?: (Point | null)[];
  photoBar?: React.ReactNode;
  header?: React.ReactNode;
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
      point: points[i] as Point | null | undefined,
      grams: String(f.amount),
    }));
  const [served, setServed] = useState(initial);
  const [share, chooseShare] = useState<Share>(1);
  const [previous, rememberPortions] = useState<{
    served: typeof served;
    share: Share;
  }>();
  const [focus, inspect] = useState<number | null>(null);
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
  /** Rebase every visible row, so later fractions start from these weights. */
  function setAmounts(amounts: number[]) {
    replacePortions(
      rows.map((row, i) => ({
        ...row,
        food: { ...row.food, amount: amounts[i]! },
        grams: String(amounts[i]!),
      })),
    );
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
  const impossible = list.some((item) => massError(item.basis, item.values));
  const usingStudy =
    !!study && rows.length === 1 && rows[0]?.food.name === study.name;
  const localRecipe =
    !cloud &&
    !usingStudy &&
    foods.length > 1 &&
    !orders.some((o) => o.title.toLowerCase() === dish.trim().toLowerCase());
  // Uncertain rows and high sodium are shown, but never block a portion offer.
  const problems = plateProblems(list, dish, { valid: !invalid, localRecipe });
  // Only offer a replacement for one unambiguous chicken entry. Keep
  // sauces, other edits and the chosen broth fraction intact.
  const chicken = served.filter(
    (row) =>
      !row.food.batch &&
      !row.food.barcode &&
      /^(?:crispy |breaded )?fried chicken(?: \(MyFCD\))?$|^ayam goreng$/i.test(
        readable(row.food.name.trim()),
      ),
  );
  const eligible =
    !pack &&
    !problems.length &&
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
  const warnings = [
    ...problems,
    ...uncertainRows(rows.filter((r) => r.uncertain).map((r) => r.food)),
    ...sodiumWarning(invalid ? [] : list, sodiumLimit, usingStudy),
  ];
  let validPrice = true;
  if (!unknownPrice && cost.trim())
    try {
      cents(cost);
    } catch {
      validPrice = false;
    }
  const guess = estimatePrice([dish, ...list.map((f) => f.name)]);
  const submit = (edit: boolean) =>
    apply(
      list,
      unknownPrice ? null : cost,
      edit,
      dish,
      undefined,
      photo && rows.length <= 8
        ? rows.map(({ point, uncertain }) => ({
            point: point ?? null,
            uncertain: !!uncertain,
          }))
        : undefined,
    );
  const comparison =
    study && !usingStudy && !invalid ? (
      <StudyComparison
        study={study}
        current={list}
        target={target}
        apply={(grams) => {
          rememberPortions({ served, share });
          edit(0);
          replacePortions([
            {
              id: -1,
              uncertain: undefined,
              point: null,
              food: {
                ...study,
                amount: weight || base > 10000 || base <= 0 ? grams : base,
              },
              detail:
                "Scaled from Yeo et al. (2021), listed in Settings. Undo portions brings the ingredients back.",
              grams: String(grams),
            },
          ]);
          weigh(null);
          showComparison(false);
        }}
      />
    ) : null;
  const plate = rows.map(({ id, uncertain, point }, i) => ({
    id,
    uncertain,
    point,
    food: list[i]!,
  }));
  const marked = plate.some((row) => row.point);
  return (
    <>
      {photo && marked && (
        <View style={{ gap: 10 }}>
          <MarkedPhoto
            photo={photo}
            description="Meal crop"
            rows={plate}
            focus={focus}
            inspect={inspect}
            move={(id, point) =>
              setServed(served.map((r) => (r.id === id ? { ...r, point } : r)))
            }
          />
          <Text style={s.note}>
            Tap a number to see the food. Drag it if it’s in the wrong place.
          </Text>
          <View
            style={[
              s.row,
              {
                justifyContent: "space-between",
                flexWrap: "nowrap",
                // Lines the text up with the photo above.
                marginHorizontal: -14,
                marginTop: -8,
              },
            ]}
          >
            {photoBar}
          </View>
        </View>
      )}
      {photo && !marked && <PlatePhoto photo={photo}>{photoBar}</PlatePhoto>}
      {header}
      <PlateTotals
        totals={t}
        count={list.length}
        valid={!invalid}
        grams={current}
        cloud={cloud}
      >
        {pair && (
          <Text style={[s.kicker, { color: "#FFCB57" }]}>
            {current === base
              ? "Two sandwiches"
              : current === Math.round(base * 50) / 100
                ? "One of two sandwiches"
                : "Adjusted from 2 sandwiches"}
          </Text>
        )}
      </PlateTotals>
      {weight === null && (
        <>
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
      {usingStudy && previous && (
        <>
          <Text style={s.note}>Whole dish from a Singapore study</Text>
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
      {warnings.length > 0 && (
        <View
          style={{
            gap: 8,
            padding: 16,
            borderRadius: 20,
            backgroundColor: "#FFEBC2",
          }}
        >
          <Text style={[s.kicker, { color: color.red }]}>Worth checking</Text>
          {warnings.map((text) => (
            <Text key={text} accessibilityRole="alert" style={s.text}>
              {text}
            </Text>
          ))}
        </View>
      )}
      {photo && (
        <IngredientTable rows={plate} focus={focus} inspect={inspect} />
      )}
      {!invalid && <MinorNutrients totals={t} count={list.length} />}
      {reviewOptions?.(!!previous && usingStudy)}
      {localRecipe && weight === null && comparison && (
        <Disclosure title="Compare with a Singapore serving">
          {comparison}
        </Disclosure>
      )}
      {satay && (
        <SatayOffer
          offer={satay}
          accept={() =>
            replacePortions(
              rows.map((r, i) =>
                i === satay.index
                  ? {
                      ...r,
                      food: satay.food,
                      grams: String(satay.food.amount),
                      detail:
                        "Chicken satay without sauce, from a Malaysian reference",
                      uncertain: false,
                    }
                  : r,
              ),
            )
          }
        />
      )}
      {pack !== undefined && weight === null && list[0]?.amount !== pack && (
        <PackOffer grams={pack} accept={() => setAmounts([pack])} />
      )}
      {weight === null && (
        <>
          {saved && (
            <SavedPortionOffer
              amounts={saved}
              exactOrder={!!order}
              accept={() => setAmounts(saved)}
            />
          )}
          {chicken.length === 1 && !invalid && pack === undefined && (
            <FriedChickenCuts
              choose={(grams) =>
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
          <WeighMeal
            weight={weight}
            valid={!!weights}
            change={weigh}
            cancel={() => weigh(null)}
            apply={() => {
              if (!weights) return;
              setAmounts(weights);
              weigh(null);
            }}
          />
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
            title="Price in S$ (0 if free)"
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
      {validPrice && (
        <View style={[s.row, { justifyContent: "space-between" }]}>
          <Text style={s.label}>
            {unknownPrice || cost.trim() ? "Price" : "Estimated price"}
          </Text>
          <Text style={s.number}>
            {unknownPrice
              ? "Unknown, not counted"
              : cost.trim()
                ? money(cents(cost), "SGD")
                : money(guess.cents, guess.currency)}
          </Text>
        </View>
      )}
      {!validPrice && <Text style={s.note}>Use a price like 5.50.</Text>}
      {weight === null && (
        <PinnedAction
          title="Confirm meal"
          summary={
            invalid
              ? "Check portions"
              : amount("energy", t.energy.value) +
                " kcal and " +
                display(t.protein.value) +
                " g protein"
          }
          disabled={impossible || !complete || !validPrice}
          onPress={() => submit(false)}
        />
      )}
    </>
  );
}

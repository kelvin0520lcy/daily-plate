import { useState } from "react";
import { Text, View } from "react-native";
import {
  amount,
  cents,
  display,
  estimatePrice,
  type Food,
  massError,
  type Order,
  price as displayPrice,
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
import { PhotoReview } from "./PhotoReview";
import { PlateTotals } from "./PlateTotals";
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
      /^(?:crispy |breaded )?fried chicken(?: · MyFCD)?$|^ayam goreng$/i.test(
        row.food.name.trim(),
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
        apply={(grams) => {
          rememberPortions({ served, share });
          edit(0);
          replacePortions([
            {
              id: -1,
              uncertain: undefined,
              food: {
                ...study,
                amount: weight || base > 10000 || base <= 0 ? grams : base,
              },
              detail:
                "Scaled from Yeo et al. (2021) · See Settings for source. Undo portions restores the ingredients.",
              grams: String(grams),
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
        {amount("energy", t.energy.value)} kcal{photo ? "\n" : " / "}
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
      <PlateTotals
        totals={t}
        count={list.length}
        valid={!invalid}
        cloud={cloud}
        overPhoto={!!photo}
      >
        {!photo && headline}
      </PlateTotals>
      {!photo && weightLabel}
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
                        "Chicken satay · Malaysian reference without sauce",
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
      {weight === null && (
        <PinnedAction
          title="Confirm meal"
          summary={
            invalid
              ? "Check portions"
              : amount("energy", t.energy.value) +
                " kcal · " +
                display(t.protein.value) +
                " g protein · " +
                Math.round(current) +
                " g"
          }
          disabled={impossible || !complete || !validPrice}
          onPress={() => submit(false)}
        />
      )}
    </>
  );
}

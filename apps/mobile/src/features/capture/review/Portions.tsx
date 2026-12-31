import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import {
  amount,
  cents,
  display,
  estimatePrice,
  type Food,
  inSentence,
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
import { shortName, studyFood } from "../../catalogue/model";
import type { Edits } from "../model";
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
import { AddFood } from "./FoodEditor";
import { FoodPanel } from "./FoodPanel";
import { IngredientTable } from "./IngredientTable";
import { MarkedPhoto } from "./MarkedPhoto";
import type { Point } from "./markers";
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
  personal = [],
  reveal,
  history = [],
  orders = [],
  dish,
  portion = "",
  details,
  uncertain = [],
  points = [],
  photoBar,
  notice,
  day,
  children,
  header,
  foods,
  apply,
  cloud,
  cost,
  price,
  start,
  changed,
}: {
  sodiumLimit?: number;
  reviewOptions?: (studySelected: boolean) => React.ReactNode;
  changeDish?: React.ReactNode;
  photo: string;
  /** Saved foods to offer when one is renamed or added. */
  personal?: Food[];
  /** Scrolls back up to the photo and its foods. */
  reveal?: () => void;
  history?: PreviousPlate[];
  orders?: Order[];
  dish: string;
  portion?: string;
  details: string[];
  uncertain?: boolean[];
  /** Where each food sits on the photo, in the order of `foods`. */
  points?: (Point | null)[];
  /** Buttons over the photo. */
  photoBar?: React.ReactNode;
  /** Questions that must be answered before anything else. */
  notice?: React.ReactNode;
  /** An earlier day the meal is saved to, such as "yesterday". */
  day?: string;
  /** Shown after everything about the portions. */
  children?: React.ReactNode;
  header?: React.ReactNode;
  foods: Food[];
  apply: ApplyMeal;
  cloud: boolean;
  cost: string;
  price: (text: string) => void;
  /** Changes made before the app was closed. */
  start?: Edits;
  /** Reports each change, and nothing once this estimate is gone. */
  changed?: (edits?: Edits) => void;
}) {
  const initial = (): Edits["served"] =>
    foods.map((f, i) => ({
      id: i,
      food: f,
      detail: details[i],
      uncertain: uncertain[i],
      point: points[i],
      grams: String(f.amount),
      whole: f.amount,
    }));
  const [served, setServed] = useState(() => start?.served ?? initial());
  const [share, chooseShare] = useState<Share>(start?.share ?? 1);
  const [previous, rememberPortions] = useState(start?.previous);
  // The food under the photo: one to check first, otherwise the heaviest in
  // calories, because a wrong weight there changes the most.
  const [focus, setFocus] = useState<number | null>(() => {
    const doubtful = uncertain.indexOf(true);
    if (doubtful >= 0) return doubtful;
    const kcal = foods.map((f) => scale(f).scaled.energy ?? 0);
    return kcal.indexOf(Math.max(...kcal));
  });
  const [renaming, rename] = useState(false);
  const [moving, setMoving] = useState<{ from: Point | null }>();
  const [adding, setAdding] = useState<"table" | "box">();
  const inspect = (id: number | null) => {
    setFocus(id);
    rename(false);
    setMoving(undefined);
  };
  /** Chosen from further down the page, so the photo comes back into view. */
  const visit = (id: number | null) => {
    inspect(id);
    if (id !== null) reveal?.();
  };
  const [unknownPrice, excludePrice] = useState(start?.unknownPrice ?? false);
  useEffect(() => {
    changed?.({ served, share, previous, unknownPrice });
  }, [changed, served, share, previous, unknownPrice]);
  useEffect(() => () => changed?.(), [changed]);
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
        whole: amounts[i]!,
      })),
    );
  }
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
    list.every(
      (f, i) => f.amount === foods[i]!.amount && f.name === foods[i]!.name,
    );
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
      photo && rows.length <= 20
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
          inspect(-1);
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
                "Scaled from Yeo et al. (2021), listed in Settings. Undo changes brings the ingredients back.",
              grams: String(grams),
              whole: grams,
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
  function changeGrams(id: number, grams: string) {
    if (id === broth?.id) chooseShare(1);
    const eaten = readDecimal(grams);
    setServed(
      served.map((r) =>
        r.id === id
          ? {
              ...r,
              grams,
              food:
                eaten > 0 && eaten <= 10000
                  ? { ...r.food, amount: eaten }
                  : r.food,
            }
          : r,
      ),
    );
  }
  function remove(id: number) {
    const remaining = served.filter((r) => r.id !== id);
    // With no solids left the broth picker disappears.
    // Keep its consumed grams when returning to a single serving.
    if (remaining.length === 1 && remaining[0] === broth)
      replacePortions(rows.filter((row) => row.id === broth?.id));
    else {
      if (id === broth?.id) chooseShare(1);
      setServed(remaining);
    }
    inspect(null);
  }
  function add(food: Food) {
    const id = Math.max(foods.length - 1, ...served.map((r) => r.id)) + 1;
    setServed([
      ...served,
      {
        id,
        food,
        detail: "You added this. Check the weight.",
        uncertain: false,
        point: null,
        grams: String(food.amount),
        whole: food.amount,
      },
    ]);
    setAdding(undefined);
    visit(id);
  }
  const chosen = rows.find((r) => r.id === focus);
  const movePoint = (id: number, point: Point | null) =>
    setServed(served.map((r) => (r.id === id ? { ...r, point } : r)));
  const addFood = (at: "table" | "box") =>
    adding === at ? (
      <AddFood
        personal={personal}
        add={add}
        enter={invalid || weight !== null ? undefined : () => submit(true)}
        close={() => setAdding(undefined)}
      />
    ) : (
      <Action
        title="Add a food"
        label={at === "box" ? "Add a missing ingredient" : "Add an ingredient"}
        kind="light"
        onPress={() => setAdding(at)}
      />
    );
  return (
    <>
      {photo && (
        <>
          <View style={{ width: "100%", maxWidth: 640, alignSelf: "center" }}>
            <MarkedPhoto
              bare
              photo={photo}
              description="Meal crop"
              rows={plate}
              focus={focus}
              inspect={inspect}
              move={movePoint}
              moving={moving}
              endMove={() => setMoving(undefined)}
            >
              {photoBar}
            </MarkedPhoto>
          </View>
          <FoodPanel
            photo={photo}
            rows={plate}
            row={plate.find((row) => row.id === focus)}
            grams={chosen?.grams ?? ""}
            whole={chosen?.whole ?? 1}
            detail={chosen?.detail}
            personal={personal}
            renaming={renaming}
            rename={rename}
            inspect={inspect}
            change={(grams) => chosen && changeGrams(chosen.id, grams)}
            replace={(food) => {
              if (!chosen) return;
              // The food is still in the same place, so its dot stays.
              setServed(
                served.map((r) =>
                  r.id === chosen.id
                    ? {
                        ...r,
                        food: { ...food, amount: r.food.amount },
                        detail: "You changed this food.",
                        uncertain: false,
                      }
                    : r,
                ),
              );
              visit(chosen.id);
            }}
            remove={
              chosen && rows.length > 1 ? () => remove(chosen.id) : undefined
            }
            mark={
              chosen
                ? () => {
                    const from = chosen.point ?? null;
                    if (!from) movePoint(chosen.id, { x: 50, y: 50 });
                    setMoving({ from });
                    reveal?.();
                  }
                : undefined
            }
          />
          <View style={{ height: 8, backgroundColor: color.soft }} />
        </>
      )}
      <View style={s.body}>
        {notice}
        {header}
        <PlateTotals
          totals={t}
          count={list.length}
          valid={!invalid}
          grams={current}
          cloud={cloud}
        >
          {pair && (
            <Text style={s.kicker}>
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
                  inspect(null);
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
                inspect(null);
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
              borderRadius: 24,
              backgroundColor: color.honey,
            }}
          >
            <Text style={s.number}>Worth checking</Text>
            {warnings.map((text) => (
              <Text key={text} accessibilityRole="alert" style={s.text}>
                {text}
              </Text>
            ))}
            {plate
              .filter((row) => row.uncertain)
              .map(({ id, food }) => (
                <Action
                  key={id}
                  title={"Change " + inSentence(shortName(food))}
                  kind="light"
                  onPress={() => {
                    visit(id);
                    rename(true);
                  }}
                />
              ))}
            {addFood("box")}
          </View>
        )}
        <View style={{ gap: 6 }}>
          <Text style={s.heading}>
            {rows.length === 1 ? "1 food" : rows.length + " foods"}
          </Text>
          <IngredientTable
            rows={plate}
            focus={focus}
            inspect={(id) => visit(id ?? focus)}
          />
          <Text style={s.note}>
            Tap a food to change its name or weight, or to remove it.
          </Text>
          {addFood("table")}
        </View>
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
          title="Weight and price"
          initiallyOpen={foods.length === 1}
          required={!validPrice || weight !== null}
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
                    compare
                      ? "Hide Singapore recipe"
                      : "Compare Singapore recipe"
                  }
                  kind="light"
                  disabled={invalid && !compare}
                  onPress={() => showComparison(!compare)}
                />
              )}
              {(weight !== null || compare) && comparison}
            </>
          )}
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
              title="Undo changes"
              onPress={() => {
                rememberPortions(undefined);
                replacePortions(initial());
                inspect(foods.length === 1 ? 0 : null);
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
                  " g protein" +
                  (day ? ", saving to " + day : "")
            }
            disabled={impossible || !complete || !validPrice}
            onPress={() => submit(false)}
          />
        )}
        {children}
      </View>
    </>
  );
}

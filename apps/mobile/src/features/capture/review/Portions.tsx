import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import {
  amount,
  cents,
  currencies,
  type Currency,
  currencySigns,
  display,
  estimatePrice,
  type Food,
  inSentence,
  kindNames,
  massError,
  type MealKind,
  money,
  type Order,
  readable,
  readDecimal,
  scale,
  totals,
} from "@diary/core";
import { KindPicker } from "../../../ui/KindPicker";
import { PinnedAction } from "../../../ui/ActionBar";
import { BringIntoView } from "../../../ui/BringIntoView";
import { Disclosure } from "../../../ui/Disclosure";
import { Action, color, Field, styles as s } from "../../../ui/controls";
import { Handwritten } from "../../../ui/Handwritten";
import { Segments } from "../../../ui/Segments";
import { font } from "../../../ui/theme";
import { shortName, studyFood } from "../../catalogue/model";
import type { Edits } from "../model";
import { brothAmount, isBroth, type Share } from "../estimation/broth";
import { packGrams, sandwichPair } from "../estimation/checks";
import { distribute } from "../estimation/measurement";
import {
  carriers,
  enrich,
  richness,
  type Richness,
  richnessTitle,
} from "../estimation/richness";
import {
  personalAmounts,
  type PreviousPlate,
  usualAmounts,
} from "../estimation/personalAmounts";
import { satayOffer } from "../estimation/satay";
import { plateProblems, sodiumWarning } from "../estimation/warnings";
import { BrothPicker } from "./BrothPicker";
import { Doubt } from "./Doubt";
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

type Row = Edits["served"][number];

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
  kind,
  changeKind,
  children,
  header,
  foods,
  apply,
  cloud,
  cost,
  currency = "SGD",
  changeCurrency,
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
  /** Which meal of the day it is, unless that isn’t known. */
  kind?: MealKind;
  changeKind?: (kind: MealKind) => void;
  /** Shown after everything about the portions. */
  children?: React.ReactNode;
  header?: React.ReactNode;
  foods: Food[];
  apply: ApplyMeal;
  cloud: boolean;
  cost: string;
  currency?: Currency;
  changeCurrency?: (currency: Currency) => void;
  price: (text: string) => void;
  /** Changes made before the app was closed. */
  start?: Edits;
  /** Reports each change, and nothing once this estimate is gone. */
  changed?: (edits?: Edits) => void;
}) {
  const initial = (): Row[] =>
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
  const [rich, setRich] = useState<Richness>(start?.rich ?? "normal");
  const [previous, rememberPortions] = useState(start?.previous);
  // The food opened under the photo.
  const [focus, setFocus] = useState<number | null>(null);
  // A doubtful food that was taken out, with its place on the plate.
  const [left, leave] = useState<{ row: Row; at: number }[]>([]);
  const [tuning, tune] = useState(false);
  const [renaming, rename] = useState(false);
  const [moving, setMoving] = useState<{ from: Point | null }>();
  const [adding, setAdding] = useState<"table" | "box">();
  // Grow each time the weight or the price is tapped beside Confirm.
  const [asked, ask] = useState({ weight: 0, price: 0, kind: 0 });
  const inspect = (id: number | null) => {
    // The next food shown must not open the keyboard by itself.
    ask({ weight: 0, price: 0, kind: 0 });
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
    changed?.({ served, share, rich, previous, unknownPrice });
  }, [changed, served, share, rich, previous, unknownPrice]);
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
  function replacePortions(next: Row[]) {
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
  const fromOrder = orders.some(
    (o) => o.title.toLowerCase() === dish.trim().toLowerCase(),
  );
  const localRecipe = !cloud && !usingStudy && foods.length > 1 && !fromOrder;
  const edited = current !== total(foods.map((f) => f.amount));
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
  const doubts = [
    ...served
      .filter((row) => row.uncertain)
      .map((row) => ({ row, at: served.indexOf(row), out: false })),
    ...left.map((one) => ({ ...one, out: true })),
  ].sort((a, b) => a.row.id - b.row.id);
  // Oil the scan listed by itself, which no dot can point at.
  const carrying = carriers(rows.map(({ food, detail }) => ({ food, detail })));
  const oil = rows.filter(
    (row, i) =>
      !row.uncertain &&
      row.point == null &&
      carrying[i] === "own oil" &&
      list[i]!.amount > 0,
  );
  const oilFoods = oil.map((row) => list[rows.indexOf(row)]!);
  const oilGrams = total(oilFoods.map((f) => f.amount));
  const oilEnergy = totals(oilFoods.map(scale)).energy.value;
  const warnings = [
    ...problems,
    ...sodiumWarning(invalid ? [] : list, sodiumLimit, usingStudy),
  ];
  let validPrice = true;
  if (!unknownPrice && cost.trim())
    try {
      cents(cost);
    } catch {
      validPrice = false;
    }
  const carried = carriers(served);
  const richTitle =
    usingStudy || /using typical spoon weights/.test(portion)
      ? undefined
      : richnessTitle(carried);
  function chooseRichness(level: Richness) {
    const change = richness[level] / richness[rich];
    const resize = (n: number) => Math.round(n * change * 100) / 100;
    setServed(
      served.map((r, i) => {
        const carries = carried[i];
        if (!carries) return r;
        if (carries === "own oil" || carries === "own gravy") {
          const grams = readDecimal(r.grams);
          return {
            ...r,
            grams: grams > 0 ? String(resize(grams)) : r.grams,
            food: { ...r.food, amount: resize(r.food.amount) },
            whole: resize(r.whole),
          };
        }
        // Always from the usual values, so choices never add up.
        const usual = r.usual ?? r.food;
        const { name, amount } = r.food;
        const food = enrich(usual, carries, level);
        return {
          ...r,
          usual,
          food:
            food.name === name && food.amount === amount
              ? food
              : { ...food, name, amount },
        };
      }),
    );
    setRich(level);
  }
  /** Calories the choice adds to what is on the plate now. */
  const richEnergy =
    rich === "normal" || invalid
      ? 0
      : rows.reduce((sum, r) => {
          const i = served.findIndex((row) => row.id === r.id);
          const grams = readDecimal(r.grams);
          const kcal = (f: Food) => ((f.values.energy ?? 0) * grams) / f.basis;
          if (carried[i]?.startsWith("own"))
            return sum + kcal(r.food) * (1 - 1 / richness[rich]);
          return sum + (r.usual ? kcal(r.food) - kcal(r.usual) : 0);
        }, 0);
  const guess = estimatePrice(
    [dish, ...list.map((f) => f.name)],
    currency,
    complete ? (t.energy.value ?? undefined) : undefined,
  );
  const priceText = unknownPrice
    ? "Unknown"
    : !validPrice
      ? undefined
      : cost.trim()
        ? money(cents(cost), currency)
        : "About " + money(guess.cents, currency);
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
          rememberPortions({ served, share, rich });
          setRich("normal");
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
  function leaveOut(row: Row) {
    leave([...left, { row, at: served.indexOf(row) }]);
    remove(row.id);
  }
  function putBack({ row, at }: { row: Row; at: number }) {
    leave(left.filter((one) => one.row !== row));
    setServed([...served.slice(0, at), row, ...served.slice(at)]);
  }
  function add(food: Food) {
    const id =
      Math.max(
        foods.length - 1,
        ...served.map((r) => r.id),
        ...left.map(({ row }) => row.id),
      ) + 1;
    setServed([
      ...served,
      {
        id,
        food,
        fixed: true,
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
          {chosen && (
            <FoodPanel
              close={() => inspect(null)}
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
              asked={rows.length === 1 ? asked.weight : 0}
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
                          // A new name keeps the values, and so the choice for
                          // oil and gravy. Another food brings its own.
                          ...(food.values !== r.food.values && {
                            usual: undefined,
                            fixed: true,
                          }),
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
          )}
        </>
      )}
      <View
        style={[
          s.body,
          {
            paddingTop: 14,
            borderTopLeftRadius: chosen ? 0 : 16,
            borderTopRightRadius: chosen ? 0 : 16,
            borderTopWidth: chosen ? 8 : 0,
            borderColor: color.soft,
            backgroundColor: color.paper,
          },
        ]}
      >
        {notice}
        {header}
        <PlateTotals
          title={readable(dish.slice(0, 1).toUpperCase() + dish.slice(1))}
          source={cloud ? "Estimated by GPT" : "Offline estimate"}
          changeDish={weight === null ? changeDish : undefined}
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
        {oilFoods.length > 0 && weight === null && (
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              columnGap: 12,
              rowGap: 8,
            }}
          >
            <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 190 }}>
              <Text style={[s.text, { fontSize: 15, lineHeight: 21 }]}>
                Includes about{" "}
                <Text style={{ fontFamily: font.bold }}>
                  {display(oilGrams)} g of{" "}
                  {oilFoods.length === 1
                    ? inSentence(shortName(oilFoods[0]!))
                    : "oil"}
                </Text>
              </Text>
              <Text style={[s.note, { fontSize: 13 }]}>
                {oilEnergy !== null && amount("energy", oilEnergy) + " kcal, "}
                can’t be seen in the photo
              </Text>
            </View>
            <Action
              kind="light"
              title={tuning && richTitle ? "Done" : "Change"}
              label={tuning && richTitle ? "Close oil" : "Change oil"}
              onPress={() => (richTitle ? tune(!tuning) : visit(oil[0]!.id))}
            />
          </View>
        )}
        {weight === null &&
          doubts.map(({ row, at, out }) => (
            <Doubt
              key={row.id}
              name={shortName(row.food)}
              grams={readDecimal(
                (rows.find((r) => r.id === row.id) ?? row).grams,
              )}
              left={out}
              leaveOut={
                out || rows.length > 1
                  ? () => {
                      if (!out) leaveOut(row);
                    }
                  : undefined
              }
              keep={() => {
                if (out) putBack({ row, at });
              }}
              change={() => {
                if (out) putBack({ row, at });
                visit(row.id);
                rename(true);
              }}
            />
          ))}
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
            {richTitle && (!oilFoods.length || tuning) && (
              <View style={{ gap: 7 }}>
                <Text style={s.kicker}>{richTitle}</Text>
                <Segments
                  name={richTitle}
                  choices={[
                    ["less", "Less"],
                    ["normal", "Normal"],
                    ["extra", "Extra"],
                  ]}
                  value={rich}
                  change={chooseRichness}
                />
                {rich !== "normal" && (
                  <Text accessibilityLiveRegion="polite" style={s.note}>
                    {Math.abs(richEnergy) >= 1 &&
                      (richEnergy > 0 ? "Adds" : "Takes off") +
                        " about " +
                        Math.round(Math.abs(richEnergy)) +
                        " kcal. "}
                    A rough adjustment, based on how much stalls differ.
                  </Text>
                )}
              </View>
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
                setRich(previous.rich);
                rememberPortions(undefined);
                inspect(null);
                weigh(null);
              }}
            />
          </>
        )}
        {changeKind && (
          <BringIntoView when={asked.kind}>
            <KindPicker value={kind} change={changeKind} />
          </BringIntoView>
        )}
        {warnings.length > 0 && (
          <View
            style={{
              gap: 8,
              padding: 14,
              borderRadius: 10,
              backgroundColor: color.honey,
            }}
          >
            <Text style={s.number}>Worth checking</Text>
            {warnings.map((text) => (
              <Text key={text} accessibilityRole="alert" style={s.text}>
                {text}
              </Text>
            ))}
            {problems.length > 0 && addFood("box")}
          </View>
        )}
        <View style={{ gap: 6 }}>
          <Handwritten
            size={28}
            aside={rows.length === 1 ? "1 food" : rows.length + " foods"}
          >
            What was in it
          </Handwritten>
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
          title="Price"
          value={priceText}
          required={!validPrice}
          asked={asked.price}
        >
          <BringIntoView when={asked.price}>
            <Segments
              choices={currencies.map((c) => [c, currencySigns[c]] as const)}
              value={currency}
              change={(c) => {
                excludePrice(false);
                changeCurrency?.(c);
              }}
            />
            <View style={s.row}>
              <Field
                title={"Price in " + currencySigns[currency] + " (0 if free)"}
                label="Meal price"
                numeric
                value={unknownPrice ? "" : cost}
                placeholder={(guess.cents / 100).toFixed(2)}
                asked={asked.price}
                error={validPrice ? undefined : "Use a price like 5.50."}
                change={(v) => {
                  excludePrice(false);
                  price(v);
                }}
              />
            </View>
            <Action
              title={unknownPrice ? "Price unknown ✓" : "Price unknown"}
              kind="light"
              onPress={() => excludePrice(!unknownPrice)}
            />
          </BringIntoView>
        </Disclosure>
        <Disclosure
          title="Weigh or edit the meal"
          initiallyOpen={foods.length === 1}
          required={weight !== null}
        >
          {weight === null ? (
            <Action title="Weigh meal" kind="light" onPress={() => weigh("")} />
          ) : (
            <WeighMeal
              weight={weight}
              current={current}
              asked={asked.weight}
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
          <Action
            kind="light"
            title="Undo changes"
            onPress={() => {
              rememberPortions(undefined);
              replacePortions(initial());
              setRich("normal");
              inspect(null);
              leave([]);
              showComparison(false);
              weigh(null);
            }}
          />
          <Action
            title="Edit ingredients & payment"
            kind="light"
            disabled={invalid || weight !== null}
            onPress={() => submit(true)}
          />
        </Disclosure>
        {weight === null && (
          <PinnedAction
            title={"Add to " + (day ?? "today")}
            note={invalid ? "Check portions" : undefined}
            assumed={[
              ...(changeKind
                ? [
                    {
                      title: "Meal",
                      value: kind ? kindNames[kind] : "Which meal?",
                      change: () =>
                        ask({ weight: 0, price: 0, kind: asked.kind + 1 }),
                    },
                  ]
                : []),
              {
                title:
                  !edited && !cloud && !fromOrder ? "Typical weight" : "Weight",
                value: invalid
                  ? "Check it"
                  : (edited ? "" : "About ") + display(current) + " g",
                change: () => {
                  if (rows.length > 1 || !photo) weigh("");
                  else setFocus(rows[0]!.id);
                  ask({ weight: asked.weight + 1, price: 0, kind: 0 });
                },
              },
              {
                title:
                  unknownPrice || cost.trim() ? "Price" : "Estimated price",
                value: priceText ?? "Check it",
                change: () =>
                  ask({ weight: 0, price: asked.price + 1, kind: 0 }),
              },
            ]}
            disabled={impossible || !complete || !validPrice}
            onPress={() => submit(false)}
          />
        )}
        {children}
      </View>
    </>
  );
}

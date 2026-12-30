import { holdDraft, forgetDraft, pendingDraft } from "./pending";
import { Disclosure } from "../../ui/Disclosure";
import { MenuRow } from "../../ui/MenuRow";
import { CloudScreen, useAutomatic } from "../cloud";
import type { Cloud } from "../cloud/model";
import { Recovery, Account, type Accounts } from "../account";
import { MealPhoto } from "../../ui/MealPhoto";
import { shortName } from "../catalogue/model";
import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import {
  AppState,
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  View,
} from "react-native";
import { Action, styles as s, color } from "../../ui/controls";
import { localDay, StaleMeal, type Meal, type Diary } from "./model";
import { foodInput, startDraft, review, type Draft } from "./draft";
import {
  MealCamera,
  ScanUsage,
  PhotoReview,
  type Vision,
  PackagedFood,
  type Login,
  type Camera,
} from "../capture";
import { Editor } from "./Editor";
import { type Order, servings, scale } from "@diary/core";
import type { Book } from "../../book";
import { Navigation, Masthead, type Tab } from "../../ui/Navigation";
import { Saved, SaveOrder } from "../saved";
import { GoalEditor } from "../goals";
import { WeekView } from "../insights";
import { Files } from "../backup";
import { DayView, Details, Summary, Bill } from "./Summary";

type Screen =
  | { kind: "camera"; draft: Draft }
  | { kind: "list" }
  | {
      kind:
        | "Saved"
        | "Week"
        | "More"
        | "goals"
        | "backup"
        | "account"
        | "recover"
        | "cloud";
    }
  | { kind: "saveOrder"; order: Order; replace: boolean; operation?: string }
  | { kind: "details" | "delete"; meal: Meal; operation: string }
  | { kind: "form"; draft: Draft }
  | { kind: "preview"; draft: Draft; result: ReturnType<typeof review> };

function read(diary: Diary, day: string) {
  try {
    return diary.list(day);
  } catch {
    return null;
  }
}

export function DiaryScreen({
  diary,
  uuid,
  book,
  login,
  vision,
  camera,
  version,
  account,
  cloud,
  onReset,
}: {
  diary: Diary;
  uuid: () => string;
  book: Book;
  login?: Login;
  vision?: Vision;
  camera?: Camera;
  version: string;
  account?: Accounts;
  cloud?: Cloud;
  onReset: (completed: boolean) => void;
}) {
  const [today, setToday] = useState(() => localDay(new Date()));
  const [day, setDay] = useState(today);
  const [meals, setMeals] = useState(() => read(diary, day));
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const reveal = useCallback(() => {
    requestAnimationFrame(() =>
      scroll.current?.scrollTo({ y: 0, animated: false }),
    );
  }, []);
  const [logout, setLogout] = useState("");
  const [page, setPage] = useState<Screen>({ kind: "list" });
  const refreshCloud = useCallback(
    () => setMeals(read(diary, day)),
    [diary, day],
  );
  const sync = useAutomatic(cloud, page.kind === "list", refreshCloud);
  const personal = useMemo(
    () =>
      page.kind === "form"
        ? book.library
            .list(false)
            .flatMap((o) => o.foods)
            .filter((f) => !f.batch)
        : [],
    [book.library, page.kind],
  );
  const [pending, setPending] = useState(() => pendingDraft(diary));
  function refreshDraft() {
    setPending(pendingDraft(diary));
  }
  function resumeDraft() {
    const saved = pendingDraft(diary);
    if (!saved) {
      refreshDraft();
      return;
    }
    setOrigin(saved.origin);
    setCreating(saved.creating);
    // The editable date may be incomplete. Keep the last valid diary day until confirmation.
    navigate({ kind: "form", draft: saved.draft });
  }
  const [busy, lock] = useState(false);
  const [origin, setOrigin] = useState<Order>();
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<Error>();
  const navigate = (next: Screen) => {
    setError(undefined);
    setPage(next);
  };
  function show(date: string) {
    refreshDraft();
    setOrigin(undefined);
    setCreating(false);
    setDay(date);
    setMeals(read(diary, date));
    navigate({ kind: "list" });
  }
  function back() {
    if (busy) return;
    if (page.kind === "preview") navigate({ kind: "form", draft: page.draft });
    else if (page.kind === "delete") navigate({ ...page, kind: "details" });
    else show(day);
  }
  useEffect(() => {
    const listener = BackHandler.addEventListener("hardwareBackPress", () => {
      if (page.kind === "list") return false;
      back();
      return true;
    });
    return () => listener.remove();
  });
  useEffect(() => {
    const refresh = () => {
      if (page.kind === "list") setPending(pendingDraft(diary));
      const now = localDay(new Date());
      if (now !== today) {
        setToday(now);
        if (day === today && page.kind === "list") {
          setDay(now);
          setMeals(read(diary, now));
        }
      }
    };
    const timer = setInterval(refresh, 30000);
    const listener = AppState.addEventListener("change", refresh);
    return () => {
      clearInterval(timer);
      listener.remove();
    };
  }, [today, day, diary, page.kind]);

  function submit() {
    try {
      if (page.kind === "form") {
        const result = review(page.draft, today);
        navigate({ kind: "preview", draft: page.draft, result });
      } else if (page.kind === "preview") {
        diary.save(page.result.command);
        forgetDraft(diary, page.draft.operation);
        show(page.draft.day);
      } else if (page.kind === "delete") {
        diary.remove(page.operation, page.meal.id, page.meal.revision);
        show(day);
      }
    } catch (e) {
      if (e instanceof StaleMeal) setError(e);
      else if (page.kind === "form" && e instanceof Error) setError(e);
      else
        setError(
          new Error(
            "Couldn’t save changes. Check available storage and retry.",
          ),
        );
    }
  }
  const form = (draft: Draft) => {
    if (page.kind === "form" || (page.kind === "camera" && draft.photo))
      holdDraft(diary, { draft, origin, creating });
    navigate({ kind: "form", draft });
  };
  const tab: Tab | undefined =
    page.kind === "list"
      ? "Diary"
      : page.kind === "Saved" || page.kind === "Week" || page.kind === "More"
        ? page.kind
        : undefined;
  function select(next: Tab) {
    setOrigin(undefined);
    setCreating(false);
    if (next === "Diary") show(today);
    else if (next === "Add")
      navigate({ kind: "camera", draft: startDraft(day, uuid) });
    else navigate({ kind: next });
  }
  function repeat(o: Order) {
    setOrigin(o);
    setCreating(false);
    const draft = startDraft(
      day,
      uuid,
      {
        ...o,
        caption: o.photo ? o.title : undefined,
        id: o.id,
        revision: 0,
        day,
        createdAt: "",
        zone: "",
        items: servings(o).map(scale),
      },
      true,
    );
    reviewExisting(draft);
  }
  function reviewExisting(draft: Draft) {
    // A label saved by an earlier version may need correction.
    try {
      navigate({ kind: "preview", draft, result: review(draft, today) });
    } catch {
      form(draft);
      setError(
        Error("Check the serving and label before repeating this meal."),
      );
    }
  }
  function saveOrder(meal: Meal, replace = false) {
    const old = replace ? origin : undefined;
    const { items, stall, purchase } = meal;
    const recipe = old?.yieldGrams !== undefined;
    const foods = items.map(({ scaled, ...food }) => food);
    const order: Order = {
      id: old?.id ?? uuid(),
      version: (old?.version ?? 0) + 1,
      photo: meal.photo,
      title:
        old?.title ??
        meal.caption ??
        items.map(shortName).join(" + ").slice(0, 100),
      stall,
      purchase,
      foods: recipe && !creating ? old.foods : foods,
      yieldGrams: old?.yieldGrams,
      portion: recipe ? (creating ? old.portion : items[0]!.amount) : undefined,
    };
    navigate({
      kind: "saveOrder",
      order,
      replace,
      operation: page.kind === "preview" ? page.draft.operation : undefined,
    });
  }
  function savePreview() {
    if (page.kind === "preview")
      saveOrder(
        { ...page.result.command, items: page.result.items },
        creating && !!origin,
      );
  }
  return (
    <KeyboardAvoidingView
      style={s.page}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        ref={scroll}
        key={page.kind + day}
        contentContainerStyle={s.body}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        {tab ? (
          <Masthead />
        ) : (
          <View style={[s.row, { justifyContent: "space-between" }]}>
            <Text style={s.kicker}>Daily Plate</Text>
            <Action
              disabled={busy}
              title={
                page.kind === "cloud"
                  ? "Back to diary"
                  : page.kind === "details"
                    ? "Back"
                    : "Cancel"
              }
              kind="light"
              onPress={() => show(day)}
            />
          </View>
        )}
        {page.kind === "camera" && (
          <>
            <MealCamera
              sodiumLimit={book.goals.effective(day).targets.sodium}
              recent={diary.recentPhotos}
              reveal={reveal}
              camera={camera}
              vision={vision}
              login={login}
              orders={book.library.list(false)}
              manual={(photo) => form({ ...page.draft, photo })}
              apply={(foods, cost, edit, dish, photo, labels) => {
                const draft = {
                  ...page.draft,
                  cost: cost ?? "",
                  unknownPrice: cost === null,
                  photo,
                  labels,
                  originalNames: foods.map((f) => f.name.trim()),
                  dish,
                  inputs: foods.map(foodInput),
                };
                if (edit) return form(draft);
                try {
                  diary.save(review(draft, today).command);
                  show(draft.day);
                } catch {
                  setError(
                    Error(
                      "Couldn’t save this meal. Check the portions and retry.",
                    ),
                  );
                }
              }}
            />
            {error && (
              <Text accessibilityRole="alert" style={s.text}>
                {error.message}
              </Text>
            )}
          </>
        )}
        {page.kind === "Saved" && (
          <Saved
            recent={[
              ...(diary.recentPhotos?.() ?? []),
              ...(diary.recentEntries?.() ?? []),
            ]}
            reuse={(meal) => {
              setOrigin(undefined);
              setCreating(false);
              const draft = startDraft(day, uuid, meal, true);
              reviewExisting(draft);
            }}
            library={book.library}
            edit={(order) => {
              setOrigin(order);
              setCreating(true);
              form(
                startDraft(
                  day,
                  uuid,
                  {
                    ...order,
                    revision: 0,
                    day,
                    createdAt: "",
                    zone: "",
                    items: order.foods.map(scale),
                  },
                  true,
                ),
              );
            }}
            repeat={repeat}
            create={() => {
              setCreating(true);
              form(startDraft(day, uuid));
            }}
          />
        )}
        {page.kind === "Week" && (
          <WeekView
            goals={book.goals}
            diary={diary}
            date={day}
            today={today}
            open={show}
          />
        )}
        {page.kind === "recover" && account?.label && account.review && (
          <Recovery
            review={account.review}
            label={account.label}
            lock={lock}
            done={(date) => show(date ?? day)}
          />
        )}
        {page.kind === "account" && account && (
          <Account account={account} lock={lock} />
        )}
        {page.kind === "cloud" && cloud && (
          <CloudScreen
            cloud={cloud}
            lock={lock}
            initial={sync.message}
            update={sync.report}
          />
        )}
        {page.kind === "More" && (
          <>
            <View style={[s.row, { justifyContent: "space-between" }]}>
              <Text style={s.title}>Settings</Text>
              <Text style={s.note}>Version {version}</Text>
            </View>
            <View
              style={{
                borderRadius: 18,
                overflow: "hidden",
                borderWidth: 1,
                borderColor: color.line,
              }}
            >
              <MenuRow
                label="Daily goals"
                note="Nutrition and spending limits"
                icon="Goals"
                onPress={() => navigate({ kind: "goals" })}
              />
              <MenuRow
                label="Backup & restore"
                note="Encrypted files, exports and reset"
                icon="Saved"
                onPress={() => navigate({ kind: "backup" })}
              />
            </View>
            {account && (
              <View style={[s.card, { borderRadius: 18, gap: 10 }]}>
                <Text style={s.heading}>
                  {account.label
                    ? "Account · " + account.label
                    : "Shared device diary"}
                </Text>
                <Text style={s.note}>
                  {account.label
                    ? cloud?.enabled()
                      ? "Encrypted sync on."
                      : "Automatic sync off."
                    : "Anyone using this unlocked app can open this diary."}{" "}
                  {login?.resume?.()
                    ? "Automatic GPT analysis is on."
                    : "Automatic GPT analysis is off."}
                </Text>
                {cloud && (
                  <>
                    <Action
                      title="Cloud sync"
                      onPress={() => navigate({ kind: "cloud" })}
                    />
                    {!!sync.message && (
                      <Text style={s.note}>{sync.message}</Text>
                    )}
                  </>
                )}
                {account.label && account.review && (
                  <Action
                    kind="light"
                    title="Find missing meals"
                    onPress={() => navigate({ kind: "recover" })}
                  />
                )}
                <Action
                  title={account.label ? "Account & privacy" : "Sign in"}
                  kind="light"
                  onPress={() => navigate({ kind: "account" })}
                />
              </View>
            )}
            {login?.quota && login.resume?.() && (
              <ScanUsage check={login.quota} />
            )}
            {login?.resume?.() && (
              <Action
                kind="light"
                title="Turn off GPT analysis"
                onPress={() => {
                  try {
                    login.signOut?.();
                    setLogout(
                      account?.label
                        ? "GPT is off. Account diary stays open."
                        : "Signed out. Meal photos stay offline.",
                    );
                  } catch {
                    setLogout(
                      "Could not clear sign-in. Unlock the device and retry.",
                    );
                  }
                }}
              />
            )}
            {logout && (logout.startsWith("Could") || !login?.resume?.()) && (
              <Text style={s.note}>{logout}</Text>
            )}
            <Disclosure title="About Daily Plate">
              <Text style={s.note}>
                Food data from USDA FoodData Central, SR Legacy 2018 · CC0.
                Check the preparation and portion before confirming.
              </Text>
              <Text style={s.note}>
                Malaysian serving estimates from MyFCD 1997 · 213023, 221013 and
                222016. Check sides and sauces separately.
              </Text>
              <Text style={s.note}>
                SG study estimates adapted from Yeo et al. (2021),
                doi.org/10.3390/foods10071659. Scaled to edible grams and
                converted to kcal. CC BY 4.0 ·
                creativecommons.org/licenses/by/4.0/
              </Text>
            </Disclosure>
          </>
        )}
        {page.kind === "goals" && (
          <GoalEditor
            initial={day}
            targets={book.goals}
            done={() => show(day)}
          />
        )}
        {page.kind === "backup" && (
          <Files
            archive={book.archive}
            syncing={cloud?.enabled()}
            lock={lock}
            reset={onReset}
            hasDraft={!!pendingDraft(diary)}
            done={() => {
              forgetDraft(diary);
              show(today);
            }}
          />
        )}
        {page.kind === "saveOrder" && (
          <SaveOrder
            base={page.order}
            replace={page.replace}
            save={(o) => {
              book.library.save(o);
              if (page.operation) forgetDraft(diary, page.operation);
              refreshDraft();
              select("Saved");
            }}
          />
        )}
        {page.kind === "list" && pending && (
          <View style={s.card}>
            <Text style={s.label}>Unfinished meal · {pending.draft.day}</Text>
            <Text style={s.note}>
              Available in this session for up to 30 minutes. A new edit
              replaces it.
            </Text>
            <View style={s.row}>
              <Action title="Resume draft" onPress={resumeDraft} />
              <Action
                title="Discard draft"
                kind="light"
                onPress={() => {
                  forgetDraft(diary);
                  refreshDraft();
                }}
              />
            </View>
          </View>
        )}
        {page.kind === "list" && !account?.label && meals?.length === 0 && (
          <Text style={s.note}>
            Shared diary · Anyone using this unlocked app can open it.
          </Text>
        )}
        {page.kind === "list" && account?.label && (
          <>
            <Text style={s.kicker}>Private diary · {account.label}</Text>
            {cloud &&
              sync.message &&
              !sync.message.startsWith("Synced at") &&
              !sync.message.startsWith("Sync off") &&
              !sync.message.startsWith("Cloud copy deleted") && (
                <Action
                  kind="light"
                  title="Review cloud sync"
                  onPress={() => navigate({ kind: "cloud" })}
                />
              )}
            {account.review && meals?.length === 0 && day === today && (
              <Action
                kind="light"
                title="Find missing meals"
                onPress={() => navigate({ kind: "recover" })}
              />
            )}
          </>
        )}
        {page.kind === "list" &&
          (meals ? (
            <DayView
              day={day}
              today={today}
              meals={meals}
              goals={book.goals.effective(day)}
              orders={book.library.list(true, 3)}
              repeat={repeat}
              manual={() => form(startDraft(day, uuid))}
              editGoals={() => navigate({ kind: "goals" })}
              select={show}
              open={(meal) =>
                navigate({ kind: "details", meal, operation: uuid() })
              }
            />
          ) : (
            <>
              <Text accessibilityRole="alert" style={s.text}>
                Unable to read meals.
              </Text>
              <Action title="Reload diary" onPress={() => show(day)} />
            </>
          ))}
        {page.kind === "form" && (
          <>
            <Text style={s.title}>
              {creating
                ? origin
                  ? "Edit favourite"
                  : "New favourite"
                : page.draft.revision
                  ? "Edit meal"
                  : "New meal"}
            </Text>
            {!page.draft.inputs[0]?.batch && (
              <PackagedFood
                login={login}
                camera={camera}
                personal={personal}
                add={(foods) => {
                  const inputs = page.draft.inputs.filter(
                    (i) =>
                      i.name ||
                      i.barcode ||
                      i.amount ||
                      i.basis !== "100" ||
                      Object.keys(i.values).length,
                  );
                  form({
                    ...page.draft,
                    inputs: [...inputs, ...foods.map(foodInput)],
                  });
                }}
              />
            )}
            <Editor
              personal={personal}
              draft={page.draft}
              change={form}
              today={today}
            />
          </>
        )}
        {page.kind === "preview" && (
          <>
            <Text style={s.title}>Review meal</Text>
            <Text style={s.note}>{page.draft.day} · Not saved yet</Text>
            <Summary items={page.result.items} />
            <Bill {...page.result.command} />
            <MealPhoto photo={page.draft.photo} size={116} />
            <Details items={page.result.items} />
            <Action title="Back to edit" kind="light" onPress={back} />
            {!creating && (
              <Action
                title="Save as favourite"
                kind="light"
                onPress={savePreview}
              />
            )}
            {origin && !creating && (
              <Action
                title="Update saved meal"
                kind="light"
                onPress={() =>
                  saveOrder(
                    { ...page.result.command, items: page.result.items },
                    true,
                  )
                }
              />
            )}
          </>
        )}
        {page.kind === "details" && (
          <>
            <Text style={s.title}>Meal details</Text>
            <Text style={s.note}>{page.meal.day}</Text>
            {page.meal.photo ? (
              <PhotoReview
                saved
                photo={page.meal.photo}
                rows={page.meal.items.map((food, id) => ({
                  food,
                  id,
                  uncertain: page.meal.labels?.[id]?.uncertain,
                }))}
              >
                <Text style={s.heading}>
                  {page.meal.caption || "Saved meal"}
                </Text>
                <Text style={s.note}>
                  {page.meal.items.length === 1
                    ? "1 ingredient"
                    : page.meal.items.length + " ingredients"}
                </Text>
              </PhotoReview>
            ) : null}
            <Summary items={page.meal.items} />
            <Bill {...page.meal} />
            {page.meal.photo ? (
              <Disclosure title="Ingredient details">
                <Details items={page.meal.items} />
              </Disclosure>
            ) : (
              <Details items={page.meal.items} />
            )}
            <Action
              title="Save as favourite"
              kind="light"
              onPress={() => saveOrder(page.meal)}
            />
            <Action
              title="Edit"
              onPress={() => form(startDraft(day, uuid, page.meal))}
            />
            <Action
              title="Copy"
              kind="light"
              onPress={() => form(startDraft(today, uuid, page.meal, true))}
            />
            <Action
              title="Delete"
              kind="danger"
              onPress={() => navigate({ ...page, kind: "delete" })}
            />
          </>
        )}
        {page.kind === "delete" && (
          <>
            <Text style={s.title}>Delete meal?</Text>
            <Text style={s.text}>
              This will permanently remove the entry for {day}.
            </Text>
            <Details items={page.meal.items} />
            <Action title="Keep meal" kind="light" onPress={back} />
          </>
        )}
      </ScrollView>
      {tab ? (
        <Navigation active={tab} select={select} />
      ) : (
        (page.kind === "preview" ||
          page.kind === "form" ||
          page.kind === "delete") && (
          <View style={[s.body, { gap: 8, paddingVertical: 10 }]}>
            {error && (
              <Text
                accessibilityRole="alert"
                style={[s.text, { color: color.red }]}
              >
                {error.message}
              </Text>
            )}
            {error instanceof StaleMeal ? (
              <Action title="Reload diary" onPress={() => show(day)} />
            ) : (
              <Action
                title={
                  page.kind === "form"
                    ? "Review meal"
                    : page.kind === "preview"
                      ? creating
                        ? "Name saved meal"
                        : "Confirm meal"
                      : "Delete meal"
                }
                kind={page.kind === "delete" ? "danger" : "primary"}
                onPress={
                  page.kind === "preview" && creating ? savePreview : submit
                }
              />
            )}
          </View>
        )
      )}
    </KeyboardAvoidingView>
  );
}

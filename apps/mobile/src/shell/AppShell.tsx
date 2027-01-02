import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AppState,
  BackHandler,
  Keyboard,
  ScrollView,
  Text,
  useColorScheme,
  View,
} from "react-native";
import {
  type Currency,
  dayInSentence,
  estimateNeeds,
  kindNames,
  type MealKind,
  listed,
  type Order,
  scale,
  servings,
  validDay,
  readable,
  shift,
  usualCurrency,
} from "@diary/core";
import type { Book } from "../book";
import { Account, type Accounts, Recovery } from "../features/account";
import { Files } from "../features/backup";
import {
  type Camera,
  type Login,
  MealCamera,
  PackagedFood,
  type ProductLookup,
  type PhotoWork,
  type Vision,
} from "../features/capture";
import { mealSource, mealTitle } from "../features/catalogue/model";
import { CloudScreen, useAutomatic } from "../features/cloud";
import type { Cloud } from "../features/cloud/model";
import {
  Bill,
  DayView,
  Details,
  type Cost,
  type Draft,
  DraftNotice,
  Editor,
  foodInput,
  forgetDraft,
  FromMemory,
  holdDraft,
  isBlank,
  MealDetails,
  type Pending,
  pendingDraft,
  type Remembered,
  RepeatMeal,
  reopenDraft,
  review,
  startDraft,
  storeDraft,
  Summary,
} from "../features/diary";
import {
  type Diary,
  kindOf,
  localDay,
  type Meal,
  type Save,
  StaleMeal,
  energyOf,
  weightOf,
} from "../features/diary/model";
import { GoalEditor } from "../features/goals";
import { WeekView } from "../features/insights";
import {
  inUse,
  type MealTime,
  mealTimes,
  type Recorded,
  type Reminders,
  scheduleInWords,
} from "../features/reminders/model";
import { DayPlan, NextReminder, ReminderSettings } from "../features/reminders";
import {
  greetingFor,
  NameEditor,
  ProfileCard,
  ProfileEditor,
  ProfileScreen,
  useGreeting,
} from "../features/profile";
import { Favourite, orderFromMeal, Saved, SaveOrder } from "../features/saved";
import { SettingsScreen } from "../features/settings";
import type { AppearanceSetting } from "../features/settings/model";
import { ActionBarHost } from "../ui/ActionBar";
import { Action, color, styles as s } from "../ui/controls";
import { type Notice, Toast } from "../ui/Toast";
import { ScrollToContext } from "../ui/BringIntoView";
import { PageTaskContext, type PageTask } from "../ui/PageTask";
import { Question } from "../ui/Question";
import { KeyboardSpace } from "../ui/KeyboardSpace";
import { useKeyboardOpen } from "../ui/useKeyboardOpen";
import { FoodPicture } from "../ui/FoodPicture";
import { MenuRow } from "../ui/MenuRow";

import { PageHeader } from "../ui/Header";
import { type AddWay, barSpace, Navigation, type Tab } from "../ui/Navigation";

type Screen =
  | { kind: "camera"; draft: Draft; restored?: PhotoWork }
  | { kind: "list" }
  | {
      kind:
        | "Saved"
        | "Week"
        | "More"
        | "profile"
        | "editName"
        | "backup"
        | "account"
        | "recover"
        | "cloud";
    }
  /** Opened from the profile, it goes back there. */
  | { kind: "editProfile"; viewed?: boolean }
  // Opened from an estimate, goals start today and may begin filled in.
  | { kind: "goals"; estimated?: "review" | "fill" }
  | { kind: "dayPlan"; day: string; move?: MealTime; opened: number }
  | { kind: "reminderSettings"; day: string }
  | { kind: "saveOrder"; order: Order; replace: boolean; operation?: string }
  | { kind: "details" | "delete"; meal: Meal; operation: string }
  | {
      kind: "form";
      draft: Draft;
      /** What was asked for, which decides what opens first. */
      way?: "packaged" | "search";
      /** The food that was tapped in the meal. */
      at?: number;
    }
  | {
      kind: "preview";
      draft: Draft;
      result: ReturnType<typeof review>;
      /** A repeated meal opens here without the form, so Android back skips it. */
      repeated?: boolean;
      /** Where the dish was found, for a meal from memory. Back leads there. */
      found?: Found;
    }
  | ({ kind: "memory" } & Memory);
/** A search for what was eaten, when there is no photo. */
type Memory = { blank: Draft; query?: string };
type Found = Memory & { start: Remembered };

const titles: Partial<Record<Screen["kind"], string>> = {
  More: "Settings",
  profile: "Profile",
  editName: "Your name",
  goals: "Daily goals",
  dayPlan: "Meal reminders",
  memory: "From memory",
  reminderSettings: "Reminder settings",
  backup: "Backup and restore",
  account: "Account",
  recover: "Device meals",
  cloud: "Cloud sync",
  delete: "Delete meal?",
};
// Nothing is lost by leaving these, so the arrow says Back.
const plain = [
  "memory",
  "More",
  "profile",
  "dayPlan",
  "reminderSettings",
  "cloud",
  "account",
  "recover",
  "backup",
] as string[];
// A tapped reminder must not close a meal that is being entered.
const entering = ["camera", "form", "preview", "saveOrder", "delete"];

function read(diary: Diary, day: string, photos?: boolean) {
  try {
    return diary.list(day, photos);
  } catch {
    return null;
  }
}

export function AppShell({
  diary,
  uuid,
  book,
  login,
  vision,
  camera,
  lookUp,
  version,
  account,
  cloud,
  reminders,
  appearance,
  onReset,
}: {
  diary: Diary;
  uuid: () => string;
  book: Book;
  login?: Login;
  vision?: Vision;
  camera?: Camera;
  lookUp?: ProductLookup;
  version: string;
  account?: Accounts;
  cloud?: Cloud;
  reminders?: Reminders;
  appearance?: AppearanceSetting;
  onReset: (completed: boolean) => void;
}) {
  // Redraws every screen when it switches between light and dark.
  useColorScheme();
  const [today, setToday] = useState(() => localDay(new Date()));
  const [day, setDay] = useState(today);
  const [meals, setMeals] = useState(() => read(diary, day));
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const scrollTo = useCallback((target: React.ComponentRef<typeof View>) => {
    const content = scroll.current?.getInnerViewRef();
    if (content)
      target.measureLayout(content, (_x, y) =>
        scroll.current?.scrollTo({ y: Math.max(0, y - 12), animated: true }),
      );
  }, []);
  const reveal = useCallback(() => {
    requestAnimationFrame(() =>
      scroll.current?.scrollTo({ y: 0, animated: false }),
    );
  }, []);
  const [task, setTask] = useState<PageTask>();
  const typing = useKeyboardOpen();
  const [page, setPage] = useState<Screen>({ kind: "list" });
  const greeting = useGreeting(
    book.person,
    page.kind === "list" && day === today,
  );
  const refreshCloud = useCallback(
    () => setMeals(read(diary, day)),
    [diary, day],
  );
  const mealsOn = useCallback(
    (date: string) => read(diary, date, false) ?? [],
    [diary],
  );
  const sync = useAutomatic(cloud, page.kind === "list", refreshCloud);
  const personal = useMemo(
    () =>
      ["form", "camera", "memory"].includes(page.kind)
        ? book.library
            .list(false)
            .flatMap((o) => o.foods)
            .filter((f) => !f.batch)
        : [],
    [book.library, page.kind],
  );
  // Reading photos on every redraw would make the Add menu stutter. A new page
  // or a sync reads them again.
  const favourites = useMemo(
    () =>
      (page.kind === "list" || page.kind === "Saved" || page.kind === "Week") &&
      meals
        ? book.library.list(true, 6)
        : [],
    [book.library, meals, page],
  );
  const [pending, setPending] = useState(() => reopenDraft(diary));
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
    navigate(
      saved.photo
        ? { kind: "camera", draft: saved.draft, restored: saved.photo }
        : { kind: "form", draft: saved.draft },
    );
  }
  function discardDraft(value: Pending) {
    forgetDraft(diary);
    refreshDraft();
    notify("Unfinished meal discarded", {
      title: "Undo",
      run: () => {
        holdDraft(diary, value);
        // Discarding erased it from the phone, so put it back there too.
        storeDraft(diary);
        refreshDraft();
        setNotice(undefined);
      },
    });
  }
  // Written once the app is left, because Android may then close it.
  const photoWork = useRef<PhotoWork>(undefined);
  const store = useRef(() => {});
  useEffect(() => {
    store.current = () =>
      storeDraft(
        diary,
        page.kind === "camera" && photoWork.current
          ? { draft: page.draft, creating: false, photo: photoWork.current }
          : undefined,
      );
  });
  useEffect(() => {
    const listener = AppState.addEventListener("change", (state) => {
      if (state !== "active") store.current();
    });
    return () => listener.remove();
  }, []);
  const holdPhoto = useCallback((work?: PhotoWork) => {
    photoWork.current = work;
    // A scan can also finish while another app is open.
    if (work && AppState.currentState === "background") store.current();
  }, []);
  const [busy, lock] = useState(false);
  // True, or the meal of the day that was asked for.
  const [adding, setAdding] = useState<boolean | MealKind>(false);
  const [origin, setOrigin] = useState<Order>();
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<Error>();
  // Pages opened from Settings return there. Unsaved work asks before closing.
  const [parent, setParent] = useState<"list" | "More">("list");
  const [fromMeals, setFromMeals] = useState(false);
  const [unsaved, setUnsaved] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [notice, setNotice] = useState<Notice>();
  const dismiss = useCallback(() => setNotice(undefined), []);
  const notify = (text: string, action?: Notice["action"]) =>
    setNotice({ id: uuid(), text, action });
  const navigate = (next: Screen) => {
    setError(undefined);
    setUnsaved(false);
    setLeaving(false);
    // An expired Undo must not return with the next tab.
    setNotice(undefined);
    setAdding(false);
    setPage(next);
  };
  function show(date: string) {
    refreshDraft();
    setOrigin(undefined);
    setCreating(false);
    setFromMeals(false);
    setDay(date);
    setMeals(read(diary, date));
    navigate({ kind: "list" });
  }
  function close() {
    if (
      page.kind === "editName" ||
      (page.kind === "editProfile" && page.viewed)
    )
      navigate({ kind: "profile" });
    else if (page.kind === "reminderSettings")
      navigate({ kind: "dayPlan", day: page.day, opened: Date.now() });
    else leavePage();
  }
  function leavePage() {
    if (page.kind === "camera") forgetDraft(diary, page.draft.operation);
    if (
      parent === "More" &&
      [
        "profile",
        "editProfile",
        "goals",
        "dayPlan",
        "backup",
        "account",
        "recover",
        "cloud",
      ].includes(page.kind)
    ) {
      refreshDraft();
      navigate({ kind: "More" });
      return;
    }
    if (page.kind === "preview" && page.found)
      return navigate({ kind: "memory", ...page.found });
    if (
      fromMeals &&
      ["camera", "form", "preview", "saveOrder", "memory"].includes(page.kind)
    ) {
      refreshDraft();
      select("Saved");
      return;
    }
    const edited =
      page.kind === "form" && page.draft.revision > 0
        ? meals?.find((meal) => meal.id === page.draft.id)
        : undefined;
    show(day);
    if (edited) setPage({ kind: "details", meal: edited, operation: uuid() });
  }
  function cancel() {
    if (busy) return;
    if (!unsaved) return close();
    // Only the Discard button drops unsaved work.
    Keyboard.dismiss();
    setLeaving(true);
  }
  function back() {
    if (busy) return;
    if (task) task.leave();
    else if (leaving) setLeaving(false);
    else if (page.kind === "preview")
      navigate({ kind: "form", draft: page.draft });
    else if (page.kind === "delete") navigate({ ...page, kind: "details" });
    else cancel();
  }
  useEffect(() => {
    const listener = BackHandler.addEventListener("hardwareBackPress", () => {
      if (adding) {
        setAdding(false);
        return true;
      }
      if (page.kind === "list") return false;
      if (page.kind === "preview" && page.repeated) cancel();
      else back();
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
  // A recorded meal needs no reminder. Undo and sync count as well.
  const times = useMemo(() => {
    const times: Recorded = {};
    if (!reminders) return times;
    for (const meal of day === today ? (meals ?? []) : mealsOn(today)) {
      const kind = mealTimes.find((name) => name === kindOf(meal));
      const at = Date.parse(meal.createdAt) || 0;
      if (kind) times[kind] = Math.max(times[kind] ?? 0, at);
    }
    return times;
  }, [reminders, meals, mealsOn, day, today]);
  const [recorded, setRecorded] = useState<Recorded>({});
  useEffect(
    () => setRecorded(reminders?.recorded(today, times) ?? {}),
    [reminders, today, times],
  );
  function planDay(date: string, move?: MealTime) {
    setParent("list");
    navigate({ kind: "dayPlan", day: date, move, opened: Date.now() });
  }
  const answer = useRef(() => {});
  useEffect(() => {
    answer.current = () => {
      const tapped = reminders?.takeTap();
      if (!tapped) return;
      if (busy || unsaved || task || entering.includes(page.kind)) return;
      const now = localDay(new Date());
      setToday(now);
      show(now);
      // An old question can still be on the phone after its day is over.
      const [date, name] = tapped.split("/") as [string, string?];
      const isMeal = (meal: MealTime) => meal === (name ?? date);
      const meal = mealTimes.find(isMeal);
      if (validDay(date)) {
        // A clock that is closed again leaves the reminder on the phone.
        if (!meal || date < now) reminders?.clearTap();
        return date < now ? planDay(now) : planDay(date, meal);
      }
      // An unfinished meal may be the one to log, so it stays in sight. The reminder stays too.
      // Build 41 asked for "log" without naming the meal.
      if (pendingDraft(diary)) return;
      reminders?.clearTap();
      if (meal && date === "photo") begin("photo", newDraft(meal, now));
      else if (meal && date === "ate") remember(meal, now);
      else setAdding(meal ?? true);
    };
  });
  useEffect(() => {
    answer.current();
    return reminders?.onTap(() => answer.current());
  }, [reminders]);

  function saved(command: Save) {
    show(command.day);
    const place = dayInSentence(command.day, today);
    if (command.revision > 0) {
      notify("Changes saved");
      return;
    }
    // One operation ID per notice makes a double tap harmless.
    const operation = uuid();
    notify("Meal saved to " + place, {
      title: "Undo",
      run: () =>
        undo(command.day, () => diary.remove(operation, command.id, 1)),
    });
  }
  /** Saves one change to a meal without opening its foods. */
  function amend(
    meal: Meal,
    change: Cost | { caption: string } | { kind: MealKind },
    done: string,
  ) {
    const { items, ...metadata } = meal;
    diary.save({
      ...metadata,
      ...change,
      operation: uuid(),
      foods: items.map(({ scaled, ...food }) => food),
    });
    const next = read(diary, meal.day);
    setMeals(next);
    const changed = next?.find((m) => m.id === meal.id);
    if (!changed) return show(meal.day);
    navigate({ kind: "details", meal: changed, operation: uuid() });
    notify(done);
  }
  function removed(meal: Meal) {
    show(meal.day);
    const { items, id: _, revision: __, ...metadata } = meal;
    const restored = { id: uuid(), operation: uuid() };
    notify("Meal deleted", {
      title: "Undo",
      run: () =>
        undo(meal.day, () =>
          // A new ID keeps the deletion intact for other synced phones.
          diary.save({
            ...metadata,
            ...restored,
            revision: 0,
            foods: items.map(({ scaled, ...food }) => food),
          }),
        ),
    });
  }
  function undo(date: string, change: () => void) {
    try {
      change();
    } catch {
      notify("Couldn’t undo. Open the meal to check it.");
      return;
    }
    setNotice(undefined);
    show(date);
  }
  /** For goals. Without details there is only something to fill in. */
  function openEstimate() {
    navigate({ kind: book.profile.read() ? "profile" : "editProfile" });
  }
  function greetByName() {
    const name = book.person.name();
    return name && greetingFor(new Date(), name);
  }
  function needs() {
    try {
      const profile = book.profile.read();
      if (!profile) return;
      const result = estimateNeeds(profile, Number(today.slice(0, 4)));
      return result.kind === "ready" ? result.targets : undefined;
    } catch {
      return;
    }
  }
  function goalsFromEstimate() {
    const { targets } = book.goals.effective(today);
    const estimated = Object.keys(targets).length ? "review" : "fill";
    navigate({ kind: "goals", estimated });
    // Filled fields are unsaved work, even before anything is typed.
    setUnsaved(estimated === "fill");
  }
  function confirm({ command }: ReturnType<typeof review>) {
    diary.save(command);
    forgetDraft(diary, command.operation);
    saved(command);
  }
  function submit(repeated?: Draft) {
    try {
      if (repeated) confirm(review(repeated, today));
      else if (page.kind === "form") {
        const result = review(page.draft, today);
        navigate({ kind: "preview", draft: page.draft, result });
      } else if (page.kind === "preview") {
        confirm(page.result);
      } else if (page.kind === "delete") {
        diary.remove(page.operation, page.meal.id, page.meal.revision);
        removed(page.meal);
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
    if (page.kind === "form" || (page.kind === "camera" && draft.photo)) {
      // Edited foods are the person's own numbers, not a share of a serving.
      if (draft.memory && page.draft.inputs !== draft.inputs)
        draft = { ...draft, memory: true };
      if (isBlank(draft)) forgetDraft(diary, draft.operation);
      else holdDraft(diary, { draft, origin, creating });
    }
    navigate({ kind: "form", draft });
  };
  const tab: Tab | undefined =
    page.kind === "list"
      ? "Diary"
      : page.kind === "Saved" || page.kind === "Week"
        ? page.kind
        : undefined;
  // Only Home shows which day is open, so other tabs always log to today.
  const logTo = page.kind === "list" ? day : today;
  function select(next: Tab) {
    setFromMeals(false);
    setOrigin(undefined);
    setCreating(false);
    if (next === "Diary") show(today);
    else navigate({ kind: next });
  }
  const kindToAdd = typeof adding === "string" ? adding : undefined;
  function newDraft(kind: MealKind | undefined = kindToAdd, on = logTo) {
    // Meals without their photos, newest first, until one has a price.
    let last: Currency | undefined;
    for (let back = 0; back < 14 && !last; back++)
      last = mealsOn(shift(today, -back))
        .flatMap(({ purchase: p }) =>
          p && p.kind !== "prepaid" ? [p.currency] : [],
        )
        .at(0);
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const { limits } = book.goals.effective(on);
    const currency = usualCurrency(limits, last, zone);
    return {
      ...startDraft(on, uuid, undefined, false, currency),
      kind,
    };
  }
  function add(way: AddWay) {
    setFromMeals(page.kind === "Saved");
    begin(way, newDraft());
  }
  function begin(way: AddWay, draft: Draft) {
    setOrigin(undefined);
    setCreating(false);
    if (way === "photo") navigate({ kind: "camera", draft });
    else
      navigate({
        kind: "form",
        draft,
        way: way === "packaged" ? way : "search",
      });
  }
  /** Logs a meal that was eaten without a photo. */
  function remember(kind = kindToAdd, date = logTo) {
    setOrigin(undefined);
    setCreating(false);
    navigate({ kind: "memory", blank: newDraft(kind, date) });
  }
  function repeat(o: Order) {
    setOrigin(o);
    setCreating(false);
    const draft = startDraft(
      logTo,
      uuid,
      {
        ...o,
        caption: readable(o.title),
        id: o.id,
        revision: 0,
        day: logTo,
        createdAt: "",
        zone: "",
        items: servings(o).map(scale),
      },
      true,
    );
    reviewExisting({ ...draft, kind: kindToAdd });
  }
  /** Shows an earlier meal for a check before it is logged again. */
  function copy(meal: Meal) {
    setOrigin(undefined);
    setCreating(false);
    reviewExisting(startDraft(logTo, uuid, meal, true));
  }
  function reviewExisting(draft: Draft, found?: Found) {
    // A label saved by an earlier version may need correction.
    try {
      navigate({
        kind: "preview",
        draft,
        result: review(draft, today),
        repeated: true,
        found,
      });
    } catch {
      form(draft);
      setError(
        Error("Check the serving and label before repeating this meal."),
      );
    }
  }
  function saveOrder(meal: Meal, replace = false) {
    const order = orderFromMeal(meal, {
      id: uuid,
      previous: replace ? origin : undefined,
      editing: creating,
    });
    navigate({
      kind: "saveOrder",
      order,
      replace,
      operation: page.kind === "preview" ? page.draft.operation : undefined,
    });
  }
  const saveChecked = (
    { command, items }: ReturnType<typeof review>,
    replace: boolean,
  ) => saveOrder({ ...command, items }, replace);
  const otherDay = (
    <>
      {page.kind === "camera" && page.draft.day !== today && (
        <View style={[s.card, { gap: 10 }]}>
          <Text style={s.number}>
            Saving to {dayInSentence(page.draft.day, today)}
          </Text>
          <Action
            title="Save to today instead"
            kind="light"
            onPress={() =>
              setPage({ ...page, draft: { ...page.draft, day: today } })
            }
          />
        </View>
      )}
    </>
  );
  const title =
    page.kind === "form"
      ? creating
        ? origin
          ? "Edit favourite"
          : "New favourite"
        : page.draft.revision
          ? "Edit meal"
          : "New meal"
      : page.kind === "preview"
        ? creating
          ? "Review favourite"
          : page.found
            ? "From memory"
            : page.repeated
              ? "Log again"
              : "Review meal"
        : page.kind === "saveOrder"
          ? page.replace
            ? "Replace saved meal?"
            : "Save this meal"
          : page.kind === "editProfile"
            ? page.viewed
              ? "Edit details"
              : "Profile"
            : titles[page.kind];
  // Today shows a whole week of goals, so the history is read once for it.
  const goalsOn = page.kind === "list" ? book.goals.lookup() : undefined;
  return (
    <ScrollToContext.Provider value={scrollTo}>
      <PageTaskContext.Provider value={setTask}>
        <ActionBarHost>
          {(pinned) => (
            <KeyboardSpace>
              <ScrollView
                ref={scroll}
                testID="page"
                scrollEnabled={!task?.still}
                accessibilityElementsHidden={!!adding}
                importantForAccessibility={
                  adding ? "no-hide-descendants" : "auto"
                }
                key={page.kind + day}
                contentContainerStyle={{
                  flexGrow: 1,
                  // A message covers what is behind it until it goes away.
                  paddingBottom: (tab ? barSpace : 0) + (notice ? 60 : 0),
                }}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
              >
                {title && (
                  <PageHeader
                    title={title}
                    back={plain.includes(page.kind) ? "Back" : "Cancel"}
                    disabled={busy}
                    leave={cancel}
                  >
                    {page.kind === "More" && (
                      <ProfileCard
                        name={book.person.name()}
                        filled={!!book.profile.read() || !!book.person.name()}
                        open={() => {
                          setParent("More");
                          navigate({ kind: "profile" });
                        }}
                      />
                    )}
                  </PageHeader>
                )}
                {page.kind === "camera" && (
                  <MealCamera
                    leave={cancel}
                    notice={otherDay}
                    day={
                      page.draft.day === today
                        ? undefined
                        : dayInSentence(page.draft.day, today)
                    }
                    sodiumLimit={
                      book.goals.effective(page.draft.day).targets.sodium
                    }
                    restored={page.restored}
                    hold={holdPhoto}
                    recent={diary.recentPhotos}
                    personal={personal}
                    reveal={reveal}
                    estimated={setUnsaved}
                    camera={camera}
                    vision={vision}
                    login={login}
                    orders={book.library.list(false)}
                    manual={(photo) => form({ ...page.draft, photo })}
                    kind={kindOf(page.draft)}
                    changeKind={(kind) =>
                      setPage({ ...page, draft: { ...page.draft, kind } })
                    }
                    currency={page.draft.currency}
                    changeCurrency={(currency) =>
                      setPage({ ...page, draft: { ...page.draft, currency } })
                    }
                    apply={(foods, cost, edit, dish, photo, labels) => {
                      const draft = {
                        ...page.draft,
                        cost: cost ?? "",
                        unknownPrice: cost === null,
                        photo,
                        labels,
                        originalNames: foods.map((f) =>
                          readable(f.name.trim()),
                        ),
                        dish,
                        inputs: foods.map(foodInput),
                      };
                      if (edit) return form(draft);
                      try {
                        const { command } = review(draft, today);
                        diary.save(command);
                        forgetDraft(diary, draft.operation);
                        saved(command);
                      } catch {
                        setError(
                          Error(
                            "Couldn’t save this meal. Check the portions and retry.",
                          ),
                        );
                      }
                    }}
                  />
                )}
                {page.kind === "Saved" && (
                  <Saved
                    recent={[
                      ...(diary.recentPhotos?.() ?? []),
                      ...(diary.recentEntries?.() ?? []),
                    ]}
                    reuse={(meal) => {
                      setFromMeals(true);
                      copy(meal);
                    }}
                    library={book.library}
                    edit={(order) => {
                      setFromMeals(true);
                      setOrigin(order);
                      setCreating(true);
                      form(
                        startDraft(
                          logTo,
                          uuid,
                          {
                            ...order,
                            revision: 0,
                            day: logTo,
                            createdAt: "",
                            zone: "",
                            items: order.foods.map(scale),
                          },
                          true,
                        ),
                      );
                    }}
                    repeat={(order) => {
                      setFromMeals(true);
                      repeat(order);
                    }}
                    create={() => {
                      setFromMeals(true);
                      setCreating(true);
                      form(newDraft());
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
                {goalsOn &&
                  (meals ? (
                    <DayView
                      day={day}
                      today={today}
                      meals={meals}
                      goals={goalsOn(day)}
                      orders={favourites}
                      mealsOn={mealsOn}
                      goalOn={(date) => goalsOn(date).targets.energy}
                      repeat={repeat}
                      again={copy}
                      add={add}
                      addKind={setAdding}
                      greeting={greeting}
                      openSettings={() => navigate({ kind: "More" })}
                      editGoals={() => {
                        setParent("list");
                        navigate({ kind: "goals" });
                      }}
                      estimateGoals={() => {
                        setParent("list");
                        openEstimate();
                      }}
                      select={show}
                      open={(meal) =>
                        navigate({ kind: "details", meal, operation: uuid() })
                      }
                      unfinished={
                        pending && (
                          <DraftNotice
                            pending={pending}
                            resume={resumeDraft}
                            discard={() => discardDraft(pending)}
                          />
                        )
                      }
                    >
                      {reminders && day === today && (
                        <NextReminder
                          reminders={reminders}
                          today={today}
                          recorded={recorded}
                          open={planDay}
                        />
                      )}
                      {account?.label && (
                        <>
                          <Text style={s.kicker}>
                            Private diary of {account.label}
                          </Text>
                          {cloud &&
                            sync.message &&
                            !sync.message.startsWith("Synced at") &&
                            !sync.message.startsWith("Sync off") &&
                            !sync.message.startsWith("Cloud copy deleted") && (
                              <Action
                                kind="light"
                                title="Review cloud sync"
                                onPress={() => {
                                  setParent("list");
                                  navigate({ kind: "cloud" });
                                }}
                              />
                            )}
                          {account.review && !meals.length && day === today && (
                            <Action
                              kind="light"
                              title="Find missing meals"
                              onPress={() => {
                                setParent("list");
                                navigate({ kind: "recover" });
                              }}
                            />
                          )}
                        </>
                      )}
                    </DayView>
                  ) : (
                    <View style={s.body}>
                      <Text accessibilityRole="alert" style={s.text}>
                        Unable to read meals.
                      </Text>
                      <Action title="Reload diary" onPress={() => show(day)} />
                    </View>
                  ))}
                {page.kind === "list" &&
                  !account?.label &&
                  meals?.length === 0 && (
                    <Text style={[s.note, { paddingHorizontal: 20 }]}>
                      This diary is shared. Anyone using this unlocked app can
                      open it.
                    </Text>
                  )}
                {page.kind === "details" && (
                  <MealDetails
                    meal={page.meal}
                    today={today}
                    leave={back}
                    saveAsFavourite={() => saveOrder(page.meal)}
                    savePrice={(cost) => amend(page.meal, cost, "Price saved")}
                    saveName={(caption) =>
                      amend(page.meal, { caption }, "Name saved")
                    }
                    saveKind={(kind) =>
                      amend(
                        page.meal,
                        { kind },
                        kind === "other"
                          ? "Moved to other meals"
                          : "Moved to " + (kind === "snack" ? "snacks" : kind),
                      )
                    }
                    edit={(at) =>
                      navigate({
                        kind: "form",
                        draft: startDraft(day, uuid, page.meal),
                        at,
                      })
                    }
                    copy={() => {
                      setOrigin(undefined);
                      setCreating(false);
                      reviewExisting(startDraft(today, uuid, page.meal, true));
                    }}
                    remove={() => navigate({ ...page, kind: "delete" })}
                  />
                )}
                {title && (
                  <View style={s.body}>
                    {page.kind === "recover" &&
                      account?.label &&
                      account.review && (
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
                      <SettingsScreen
                        version={version}
                        account={account}
                        cloud={cloud}
                        login={login}
                        syncMessage={sync.message}
                        appearance={appearance}
                        reminders={
                          reminders &&
                          scheduleInWords(
                            reminders.read(),
                            reminders.clock,
                            today,
                            reminders.waiting(),
                          )
                        }
                        open={(kind) => {
                          setParent("More");
                          if (kind !== "reminders") return navigate({ kind });
                          const used = reminders && inUse(reminders.read());
                          navigate({
                            kind: "dayPlan",
                            day: used ? today : "usual",
                            opened: Date.now(),
                          });
                        }}
                      />
                    )}
                    {page.kind === "dayPlan" && reminders && (
                      <DayPlan
                        // A new tap starts the page again.
                        key={page.opened}
                        reminders={reminders}
                        today={today}
                        start={page.day}
                        move={page.move}
                        recorded={recorded}
                        greeting={greetByName()}
                        settings={(day) =>
                          navigate({ kind: "reminderSettings", day })
                        }
                        done={close}
                      />
                    )}
                    {page.kind === "reminderSettings" && reminders && (
                      <ReminderSettings reminders={reminders} />
                    )}
                    {page.kind === "goals" && (
                      <GoalEditor
                        initial={
                          parent === "More" || page.estimated ? today : day
                        }
                        estimate={needs()}
                        start={page.estimated}
                        openProfile={openEstimate}
                        today={today}
                        targets={book.goals}
                        touched={() => setUnsaved(true)}
                        done={(from) => {
                          close();
                          notify(
                            from > today
                              ? "Goals saved from " + dayInSentence(from, today)
                              : "Goals saved",
                          );
                        }}
                      />
                    )}
                    {page.kind === "profile" && (
                      <ProfileScreen
                        name={book.person.name()}
                        profile={book.profile.read()}
                        today={today}
                        goals={book.goals.effective(today).targets}
                        edit={() =>
                          navigate({ kind: "editProfile", viewed: true })
                        }
                        editName={() => navigate({ kind: "editName" })}
                        useEstimate={goalsFromEstimate}
                      />
                    )}
                    {page.kind === "editName" && (
                      <NameEditor
                        person={book.person}
                        shared={!account?.label}
                        touched={() => setUnsaved(true)}
                        done={(message) => {
                          close();
                          if (message) notify(message);
                        }}
                      />
                    )}
                    {page.kind === "editProfile" && (
                      <ProfileEditor
                        store={book.profile}
                        today={today}
                        goals={book.goals.effective(today).targets}
                        shared={!account?.label}
                        syncing={!!cloud?.enabled()}
                        touched={() => setUnsaved(true)}
                        saved={() => {
                          close();
                          notify("Details saved");
                        }}
                        removed={() => {
                          leavePage();
                          notify("Body details deleted");
                        }}
                        useEstimate={goalsFromEstimate}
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
                          if (page.operation)
                            forgetDraft(diary, page.operation);
                          refreshDraft();
                          select("Saved");
                          notify("Saved to Meals");
                        }}
                      />
                    )}
                    {page.kind === "memory" && (
                      <FromMemory
                        blank={page.blank}
                        kind={page.blank.kind}
                        asked={page.query}
                        today={today}
                        mealsOn={mealsOn}
                        personal={personal}
                        uuid={uuid}
                        choose={(draft, query, start) =>
                          reviewExisting(draft, {
                            blank: page.blank,
                            query,
                            start,
                          })
                        }
                        type={() =>
                          navigate({
                            kind: "form",
                            draft: { ...page.blank, memory: true },
                          })
                        }
                      />
                    )}
                    {page.kind === "form" && (
                      <>
                        {!page.draft.inputs[0]?.batch && (
                          <PackagedFood
                            start={page.way === "packaged"}
                            login={login}
                            camera={camera}
                            personal={personal}
                            logged={(code) => {
                              try {
                                return diary.packaged?.(code);
                              } catch {
                                // The label can still be added by hand.
                              }
                            }}
                            lookUp={lookUp}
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
                          dated={!creating}
                          at={page.at}
                          search={page.way === "search"}
                        />
                      </>
                    )}
                    {page.kind === "preview" && page.repeated && (
                      <RepeatMeal
                        key={page.draft.operation}
                        draft={page.draft}
                        today={today}
                        start={page.found?.start}
                        save={submit}
                        edit={form}
                        favourite={(checked) => saveChecked(checked, false)}
                        replace={
                          origin && ((checked) => saveChecked(checked, true))
                        }
                      />
                    )}
                    {page.kind === "preview" && !page.repeated && (
                      <>
                        <Text style={s.note}>
                          {creating
                            ? "Not saved yet. Your diary stays the same."
                            : "Not saved yet. This goes to " +
                              listed(
                                dayInSentence(page.draft.day, today),
                                page.result.command.kind &&
                                  kindNames[
                                    page.result.command.kind
                                  ].toLowerCase(),
                              ) +
                              "."}
                        </Text>
                        <View style={{ flexDirection: "row", gap: 16 }}>
                          <FoodPicture
                            photo={page.draft.photo}
                            name={
                              readable(page.result.command.caption || "") ||
                              mealTitle(page.result.items)
                            }
                            size={76}
                          />
                          <View
                            style={{ flex: 1, gap: 4, alignSelf: "center" }}
                          >
                            <Text style={s.heading}>
                              {readable(page.result.command.caption || "") ||
                                mealTitle(page.result.items)}
                            </Text>
                            <Bill
                              {...page.result.command}
                              source={mealSource({
                                ...page.result.command,
                                items: page.result.items,
                              })}
                            />
                          </View>
                        </View>
                        <Summary items={page.result.items} />
                        <Details items={page.result.items} />
                        <Action
                          title="Back to edit"
                          kind="light"
                          onPress={back}
                        />
                        {!creating && (
                          <Action
                            title="Save as favourite"
                            kind="light"
                            onPress={() => saveChecked(page.result, false)}
                          />
                        )}
                        {origin && !creating && (
                          <Action
                            title="Update saved meal"
                            kind="light"
                            onPress={() => saveChecked(page.result, true)}
                          />
                        )}
                      </>
                    )}
                    {page.kind === "delete" && (
                      <>
                        <Text style={s.heading}>
                          {readable(page.meal.caption || "") ||
                            mealTitle(page.meal.items)}
                        </Text>
                        <Text style={s.label}>
                          {listed(
                            weightOf(page.meal),
                            energyOf(page.meal.items),
                          )}
                        </Text>
                        <Text style={s.text}>
                          This removes the entry for{" "}
                          {dayInSentence(page.meal.day, today)}.
                        </Text>
                        <Action title="Keep meal" kind="light" onPress={back} />
                      </>
                    )}
                  </View>
                )}
              </ScrollView>
              {leaving && (
                <Question
                  title={
                    page.kind === "camera"
                      ? "Leave without saving this meal?"
                      : page.kind === "editProfile"
                        ? "Leave without saving your details?"
                        : page.kind === "editName"
                          ? "Leave without saving your name?"
                          : "Leave without saving your goals?"
                  }
                  dropTitle={
                    page.kind === "camera" ? "Discard meal" : "Discard changes"
                  }
                  keep={() => setLeaving(false)}
                  drop={close}
                />
              )}
              {notice &&
                (tab || ["More", "profile", "details"].includes(page.kind)) && (
                  <View
                    pointerEvents="box-none"
                    style={{
                      position: "absolute",
                      left: 0,
                      right: 0,
                      bottom: tab
                        ? barSpace - 18
                        : page.kind === "details"
                          ? 108
                          : 8,
                    }}
                  >
                    <Toast key={notice.id} notice={notice} dismiss={dismiss} />
                  </View>
                )}
              {tab ? (
                // The tabs would cover what a search finds.
                !typing && (
                  <Navigation
                    active={tab}
                    select={select}
                    open={!!adding}
                    title={
                      kindToAdd && "Add " + kindNames[kindToAdd].toLowerCase()
                    }
                    toggle={setAdding}
                    add={add}
                  >
                    <MenuRow
                      label="Forgot the photo?"
                      note="Log it from memory, with a rough portion."
                      onPress={() => {
                        setFromMeals(page.kind === "Saved");
                        remember();
                      }}
                    />
                    {favourites[0] && (
                      <Favourite
                        order={favourites[0]}
                        again={() => {
                          setFromMeals(page.kind === "Saved");
                          repeat(favourites[0]!);
                        }}
                      />
                    )}
                  </Navigation>
                )
              ) : page.kind === "camera" ||
                page.kind === "details" ||
                page.kind === "editName" ||
                (page.kind === "preview" && page.repeated) ? (
                <>
                  {error && (
                    <Text
                      accessibilityRole="alert"
                      style={[
                        s.text,
                        {
                          color: color.red,
                          paddingHorizontal: 20,
                          paddingTop: 8,
                        },
                      ]}
                    >
                      {error.message}
                    </Text>
                  )}
                  {pinned}
                </>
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
                                : page.draft.revision
                                  ? "Save changes"
                                  : "Add to " +
                                    dayInSentence(page.draft.day, today)
                              : "Delete meal"
                        }
                        kind={page.kind === "delete" ? "danger" : "primary"}
                        onPress={
                          page.kind === "preview" && creating
                            ? () => saveChecked(page.result, !!origin)
                            : () => submit()
                        }
                      />
                    )}
                  </View>
                )
              )}
            </KeyboardSpace>
          )}
        </ActionBarHost>
      </PageTaskContext.Provider>
    </ScrollToContext.Provider>
  );
}

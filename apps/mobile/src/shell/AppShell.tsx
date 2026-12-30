import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AppState,
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  View,
} from "react-native";
import { type Order, scale, servings } from "@diary/core";
import type { Book } from "../book";
import { Account, type Accounts, Recovery } from "../features/account";
import { Files } from "../features/backup";
import {
  type Camera,
  type Login,
  MealCamera,
  PackagedFood,
  type Vision,
} from "../features/capture";
import { CloudScreen, useAutomatic } from "../features/cloud";
import type { Cloud } from "../features/cloud/model";
import {
  Bill,
  DayView,
  Details,
  type Draft,
  DraftNotice,
  Editor,
  foodInput,
  forgetDraft,
  holdDraft,
  MealDetails,
  pendingDraft,
  review,
  startDraft,
  Summary,
} from "../features/diary";
import {
  type Diary,
  localDay,
  type Meal,
  StaleMeal,
} from "../features/diary/model";
import { GoalEditor } from "../features/goals";
import { WeekView } from "../features/insights";
import { orderFromMeal, Saved, SaveOrder } from "../features/saved";
import { SettingsScreen } from "../features/settings";
import { Action, color, styles as s } from "../ui/controls";
import { MealPhoto } from "../ui/MealPhoto";
import { Masthead, Navigation, type Tab } from "../ui/Navigation";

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

export function AppShell({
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
          <SettingsScreen
            version={version}
            account={account}
            cloud={cloud}
            login={login}
            syncMessage={sync.message}
            open={(kind) => navigate({ kind })}
          />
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
          <DraftNotice
            day={pending.draft.day}
            resume={resumeDraft}
            discard={() => {
              forgetDraft(diary);
              refreshDraft();
            }}
          />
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
          <MealDetails
            meal={page.meal}
            saveAsFavourite={() => saveOrder(page.meal)}
            edit={() => form(startDraft(day, uuid, page.meal))}
            copy={() => form(startDraft(today, uuid, page.meal, true))}
            remove={() => navigate({ ...page, kind: "delete" })}
          />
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

import type { PreviousPlate } from "../estimation/personalAmounts";
import { photoPortion } from "../estimation/photoPortion";
import {
  dishKey,
  estimate,
  malaysianServing,
  menu,
  studyFood,
} from "../../catalogue/model";
import { localPortion } from "../estimation/localPortion";
import { Portions, type ApplyMeal } from "../review/Portions";
import { useEffect, useState, useRef } from "react";
import { request } from "@diary/contracts";
import {
  TextInput,
  AppState,
  View,
  Text,
  Image,
  ActivityIndicator,
} from "react-native";
import type { Food, Order } from "@diary/core";
import { DishSearch } from "./DishSearch";
import { styles as s, Action, color } from "../../../ui/controls";
import { SignIn } from "./SignIn";
import {
  regionalHint,
  timedScan,
  type Camera,
  type Login,
  type Scanner,
} from "../model";

type Guess = { name: string; score: number };
export type Vision = {
  thumbnail?: (photo: string) => Promise<string>;
  classify?: (image: string) => Promise<Guess[]>;
  browse?: () => Promise<string | undefined>;
  pick?: () => Promise<string | undefined>;
};
interface Props {
  sodiumLimit?: number;
  recent?: () => PreviousPlate[];
  reveal?: () => void;
  camera?: Camera;
  vision?: Vision;
  login?: Login;
  orders: Order[];
  manual: (photo?: string) => void;
  apply: ApplyMeal;
}
export function MealCamera({
  sodiumLimit,
  recent,
  reveal,
  camera: Lens,
  vision,
  login,
  orders,
  manual,
  apply,
}: Props) {
  const [history] = useState(
    () => recent?.().map(({ caption, items }) => ({ caption, items })) ?? [],
  );
  const [dishHint, setHint] = useState("");
  const [foods, replace] = useState<Food[]>([]);
  const validHint =
    !dishHint.trim() || request.shape.hint.safeParse(dishHint.trim()).success;
  const [photo, setPhoto] = useState("");
  const [thumb, setThumb] = useState<string | null>(null);
  const [keep, setKeep] = useState(true);
  const thumbnail = vision?.thumbnail;
  useEffect(() => {
    if (!photo || !thumbnail) return;
    let live = true;
    thumbnail(photo).then(
      (v) => {
        if (live) setThumb(v);
      },
      () => {
        if (live) setThumb("");
      },
    );
    return () => {
      live = false;
    };
  }, [photo, thumbnail]);
  const [guesses, setGuesses] = useState<Guess[]>([]);
  const [title, name] = useState("");

  const [alternative, suggest] = useState<string>();
  const [original, remember] = useState<Food[]>();
  const [portion, setPortion] = useState("");
  const [uncertain, setUncertain] = useState<boolean[]>([]);
  const [details, setDetails] = useState<string[]>([]);
  const [cost, price] = useState("");
  const [busy, lock] = useState("");
  const [message, notify] = useState("");
  const [signing, sign] = useState(false);
  const [scan, setScan] = useState<Scanner | undefined>(() =>
    login?.resume?.(),
  );
  const [cloud, remote] = useState(false);
  const [query, search] = useState("");
  const active = useRef<AbortController | null>(null);
  function cancel() {
    active.current?.abort();
    active.current = null;
    lock("");
  }
  const mounted = useRef(true);
  const picking = useRef(false);
  async function choosePhoto(source: "pick" | "browse") {
    const selectImage = vision?.[source];
    if (!selectImage || picking.current) return;
    picking.current = true;
    notify("");
    try {
      const image = await selectImage();
      if (image) await inspect(image);
    } catch {
      if (mounted.current)
        notify(
          source === "pick" && vision?.browse
            ? "Couldn’t open the photo picker or image. Try Browse files."
            : "Couldn’t read this image. Try a smaller JPEG or PNG.",
        );
    } finally {
      picking.current = false;
    }
  }
  useEffect(() => {
    mounted.current = true;
    const sub = AppState.addEventListener("change", (v) => {
      if (v !== "active" && active.current) {
        cancel();
        notify("Analysis stopped. Try again when ready.");
      }
    });
    return () => {
      active.current?.abort();
      active.current = null;
      mounted.current = false;
      sub.remove();
    };
  }, []);
  // Wait until the result replaces the focused search field on Android.
  useEffect(() => {
    if (!title || busy) return;
    reveal?.();
  }, [title, busy, reveal, cloud]);
  function select(dish: string) {
    if (dish) setGuesses([]);
    suggest(undefined);
    setPortion("");
    setDetails([]);
    setUncertain([]);
    name(dish);
    remote(false);
    const raw = estimate(dish, orders);
    remember(undefined);
    if (orders.some((o) => o.title.toLowerCase() === dish.trim().toLowerCase()))
      replace(raw);
    else {
      const adjusted = localPortion(dish, raw);
      replace(adjusted.foods);
      if (adjusted.note) setPortion(adjusted.note);
      else if (malaysianServing(dish)) setPortion(malaysianServing(dish)!);
      else if (raw.length === 1 && raw[0]!.name === studyFood(dish)?.name) {
        const { amount, basis } = raw[0]!;
        setPortion(
          (amount === basis
            ? "Singapore sample"
            : "Singapore stall reference") +
            " · " +
            amount +
            " g. Adjust to your serving.",
        );
      } else if (
        raw.length === 1 &&
        raw[0]?.source &&
        !menu.includes(dish.trim().toLowerCase())
      )
        setPortion("100 g reference · choose the amount you ate.");
    }
    notify("");
    search("");
  }
  async function inspect(image: string, scanner = scan) {
    if (!image || !mounted.current || active.current) return;
    if (!validHint) return;
    setPhoto(image);
    setGuesses([]);
    select("");
    let reason = "";
    if (scanner && AppState.currentState === "active") {
      const op = new AbortController();
      active.current = op;
      lock("Estimating foods and portions…");
      try {
        const result = await timedScan(
          scanner,
          "plate",
          image,
          op,
          18000,
          dishHint.trim(),
        );
        if (active.current !== op || op.signal.aborted) return;
        if (result.mode !== "plate") throw Error("Expected meal");
        const adjusted = photoPortion(
          result,
          orders.flatMap((o) => o.foods).filter((f) => !f.batch),
        );
        const { rows, raw } = adjusted;
        replace(adjusted.foods);
        if (adjusted.note) remember(raw);
        remote(true);
        name(
          result.dish?.trim() ||
            result.items
              .map((i) => i.name)
              .slice(0, 3)
              .join(" · "),
        );
        const hint = regionalHint(
          result.dish ?? "",
          result.items.map((item) => item.name),
        );
        const candidate = dishHint.trim() || hint;
        if (
          candidate &&
          dishKey(candidate) !== dishKey(result.dish ?? "") &&
          estimate(candidate, orders).length &&
          (menu.includes(candidate.toLowerCase()) ||
            orders.some(
              (o) => o.title.toLowerCase() === candidate.toLowerCase(),
            ))
        )
          suggest(candidate);
        setPortion([result.portion, adjusted.note].filter(Boolean).join("\n"));
        setUncertain(result.items.map((i) => i.confidence === "low"));
        setDetails(
          rows.map((r, i) => {
            const item = result.items[i]!;
            return [
              item.preparation,
              item.confidence + " confidence",
              "origin" in r ? r.origin : "",
              item.alternative ? "Possibly " + item.alternative : "",
            ]
              .filter(Boolean)
              .join(" · ");
          }),
        );
        return;
      } catch (error) {
        if (active.current !== op) return;
        reason =
          error instanceof Error && error.message.startsWith("Scan: ")
            ? error.message.slice(6)
            : "GPT unavailable. Using offline recognition.";
        if (login?.resume && !login.resume()) setScan(undefined);
      } finally {
        if (active.current === op) {
          active.current = null;
          lock("");
        }
      }
    }
    if (dishHint.trim()) {
      const match = [...orders.map((o) => o.title), ...menu].find(
        (d) => d.toLowerCase() === dishHint.trim().toLowerCase(),
      );
      if (match && estimate(match, orders).length) {
        select(match);
        notify(reason);
      } else {
        search(dishHint.trim());
        notify(reason + " Choose a matching dish below or enter it manually.");
      }
      return;
    }
    if (!vision?.classify) {
      notify(reason);
      return;
    }
    const op = new AbortController();
    active.current = op;
    lock("Checking on this phone…");
    try {
      const list = await vision.classify(image);
      if (op.signal.aborted) return;
      const supported = list.filter((g) => estimate(g.name, orders).length > 0);
      setGuesses(supported);
      if (list[0] && list[0].score >= 0.4 && supported[0] === list[0]) {
        select(list[0].name);
        notify(reason);
      } else if (list[0] && list[0].score >= 0.4 && !supported.length) {
        notify(
          (
            reason +
            " Unsure about “" +
            list[0].name +
            "”. No offline nutrition match. Try another name."
          ).trim(),
        );
      } else
        notify(
          (reason + " Unsure which dish this is. Try a name below.").trim(),
        );
    } catch {
      if (!op.signal.aborted)
        notify(
          (
            reason + " Device recognition unavailable. Choose a dish below."
          ).trim(),
        );
    } finally {
      if (active.current === op) {
        active.current = null;
        lock("");
      }
    }
  }
  const dishSearch = (
    <DishSearch
      key={title}
      query={query}
      change={search}
      select={select}
      orders={orders}
      replaceScan={cloud}
    />
  );
  const reviewOptions = (studySelected = false) => (
    <>
      {!studySelected && !!portion && (
        <Text style={s.note}>
          {cloud ? "Photo notes · " : ""}
          {portion}
        </Text>
      )}
      {!studySelected && cloud && alternative && (
        <>
          <Text style={s.note}>
            {dishHint.trim()
              ? "Your dish name differs from the scan."
              : "Possible local dish."}{" "}
            Use a local serving in place of these ingredients?
          </Text>
          <Action
            kind="light"
            title={"Use " + alternative + " instead"}
            onPress={() => select(alternative)}
          />
        </>
      )}
      {!studySelected && original && (
        <Action
          kind="light"
          title="Use original photo estimate"
          onPress={() => {
            replace(original);
            remember(undefined);
            setPortion("Using original photo estimate.");
          }}
        />
      )}
      {!cloud && guesses.length > 0 && (
        <View style={s.row}>
          {guesses
            .filter((g) => g.name !== title)
            .map((g) => (
              <Action
                key={g.name}
                kind="light"
                title={g.name}
                onPress={() => select(g.name)}
              />
            ))}
        </View>
      )}
      {thumbnail && (
        <>
          {thumb === null ? (
            <Text style={s.note}>Preparing photo…</Text>
          ) : thumb ? (
            <Action
              title={keep ? "Keep photo with meal ✓" : "Keep photo with meal"}
              kind="light"
              onPress={() => setKeep(!keep)}
            />
          ) : (
            <Text style={s.note}>
              Photo unavailable. You can still log this meal.
            </Text>
          )}
        </>
      )}
    </>
  );
  if (!photo)
    return (
      <>
        <Text style={s.title}>What’s on your plate?</Text>
        {scan && (
          <Text style={s.note}>
            GPT auto · Photos and dish names go to OpenAI via Supabase. Keep
            faces out of frame. Turn off GPT analysis in Settings. Encrypted
            sync is separate.
          </Text>
        )}
        <TextInput
          style={s.field}
          accessibilityLabel="Dish name (optional)"
          placeholder="Auto-detect or type a dish name"
          placeholderTextColor={color.green}
          value={dishHint}
          maxLength={80}
          onChangeText={setHint}
        />
        {!validHint && (
          <Text style={s.note}>
            Use a simple food name without special symbols or clear for
            auto-detection.
          </Text>
        )}
        {Lens && validHint && (
          <View
            style={{
              padding: 12,
              gap: 10,
              backgroundColor: color.ink,
              borderRadius: 10,
            }}
          >
            <Lens photo={inspect} />
          </View>
        )}
        {validHint && (vision?.pick || vision?.browse) && (
          <View style={[s.row, { flexWrap: "wrap" }]}>
            {vision.pick && (
              <Action
                title="Choose meal photo"
                kind="light"
                onPress={() => choosePhoto("pick")}
              />
            )}
            {vision.browse && (
              <Action
                title="Browse files"
                kind="light"
                onPress={() => choosePhoto("browse")}
              />
            )}
          </View>
        )}
        {!!message && <Text style={s.note}>{message}</Text>}
        <Action title="Enter manually" kind="light" onPress={() => manual()} />
      </>
    );
  return (
    <>
      <View style={s.row}>
        {!foods.length && (
          <Image
            accessibilityLabel="Meal crop"
            style={{ width: 98, height: 98, borderRadius: 6 }}
            source={{ uri: "data:image/jpeg;base64," + photo }}
          />
        )}
        <View style={[s.row, { flex: 1, justifyContent: "space-between" }]}>
          <Text style={s.kicker}>
            {cloud
              ? "GPT · estimate"
              : busy
                ? "Analysing…"
                : foods.length
                  ? "Offline estimate"
                  : "On this phone"}
          </Text>
          <Action
            title="Retake"
            kind="light"
            onPress={() => {
              cancel();
              setPhoto("");
              setHint("");
              setThumb(null);
              setKeep(true);
              price("");
              sign(false);
              notify("");
            }}
          />
        </View>
      </View>
      {busy ? (
        <>
          <ActivityIndicator />
          <Text style={s.heading}>{busy}</Text>
          <Action kind="light" title="Cancel analysis" onPress={cancel} />
        </>
      ) : (
        <>
          {!cloud && login && !scan && (
            <>
              {signing && (
                <Text style={s.note}>
                  Sign in to send this photo and its dish name now. Avoid
                  personal details. OpenAI may retain inputs for up to 30 days.
                </Text>
              )}
              {signing ? (
                <SignIn
                  login={login}
                  done={(fn) => {
                    setScan(() => fn);
                    sign(false);
                    void inspect(photo, fn);
                  }}
                />
              ) : (
                <Action
                  title="Sign in for GPT analysis"
                  kind="light"
                  onPress={() => sign(true)}
                />
              )}
            </>
          )}
          {!!message && (
            <Text
              accessibilityRole="alert"
              style={foods.length ? s.note : [s.text, { color: color.red }]}
            >
              {message}
            </Text>
          )}
          {!!title && (
            <Text style={s.heading}>
              {title.slice(0, 1).toUpperCase() + title.slice(1)}
            </Text>
          )}
          {(!foods.length || (thumbnail && thumb === null)) && reviewOptions()}
          {foods.length > 0 && !(thumbnail && thumb === null) ? (
            <Portions
              sodiumLimit={sodiumLimit}
              reviewOptions={reviewOptions}
              changeDish={cloud ? dishSearch : undefined}
              history={history}
              photo={photo}
              orders={orders}
              key={title + String(cloud) + String(!!original)}
              foods={foods}
              dish={title}
              details={details}
              uncertain={uncertain}
              cost={cost}
              price={price}
              apply={(foods, cost, edit, dish, _photo, labels) =>
                apply(
                  foods,
                  cost,
                  edit,
                  dish,
                  keep && thumb ? thumb : undefined,
                  keep && thumb ? labels : undefined,
                )
              }
              cloud={cloud}
              portion={portion}
            />
          ) : !foods.length && title ? (
            <Text accessibilityLiveRegion="polite" style={s.text}>
              No offline nutrition match for this suggestion. Choose another
              dish or enter the ingredients manually.
            </Text>
          ) : null}
          {!cloud && dishSearch}
          <Action
            title="Enter manually"
            kind="light"
            disabled={!!thumbnail && thumb === null}
            onPress={() => manual(keep && thumb ? thumb : undefined)}
          />
        </>
      )}
    </>
  );
}

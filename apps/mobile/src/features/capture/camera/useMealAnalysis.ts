import { useEffect, useMemo, useRef, useState } from "react";
import { request } from "@diary/contracts";
import type { Food, Order } from "@diary/core";
import {
  dish as knownDish,
  dishKey,
  servingLabel,
  estimate,
  malaysianServing,
  menu,
  studyFood,
} from "../../catalogue/model";
import { localPortion } from "../estimation/localPortion";
import { photoPortion } from "../estimation/photoPortion";
import {
  type Analysis,
  type Guess,
  type Login,
  type Position,
  regionalHint,
  type Scanner,
  timedScan,
} from "../model";

export type Vision = {
  thumbnail?: (photo: string) => Promise<string>;
  classify?: (image: string) => Promise<Guess[]>;
  browse?: () => Promise<string | undefined>;
  pick?: () => Promise<string | undefined>;
};

/**
 * Runs one photo through the scan service, then the offline model or dish menu,
 * and holds the resulting draft. A scan keeps going while another app is open.
 * Cancelling or retaking ends it.
 */
export function useMealAnalysis({
  vision,
  login,
  orders,
  restored,
}: {
  vision?: Vision;
  login?: Login;
  orders: Order[];
  /** A photo from before the app was closed. */
  restored?: Analysis;
}) {
  const [dishHint, setDishHint] = useState(restored?.dishHint ?? "");
  const [foods, setFoods] = useState<Food[]>(restored?.foods ?? []);
  const validHint =
    !dishHint.trim() || request.shape.hint.safeParse(dishHint.trim()).success;
  const [photo, setPhoto] = useState(restored?.photo ?? "");
  const [thumb, setThumb] = useState<string | null>(null);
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
  const [guesses, setGuesses] = useState<Guess[]>(restored?.guesses ?? []);
  const [title, setTitle] = useState(restored?.title ?? "");

  const [alternative, setAlternative] = useState(restored?.alternative);
  const [original, setOriginal] = useState(restored?.original);
  const [portion, setPortion] = useState(restored?.portion ?? "");
  const [uncertain, setUncertain] = useState<boolean[]>(
    restored?.uncertain ?? [],
  );
  // Where each food sits on the square photo, in percent. Same order as foods.
  const [points, setPoints] = useState<Position[]>(restored?.points ?? []);
  const [details, setDetails] = useState<string[]>(restored?.details ?? []);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState(restored?.message ?? "");
  const [stopped, setStopped] = useState(restored?.stopped ?? "");
  const [scan, setScan] = useState<Scanner | undefined>(() =>
    login?.resume?.(),
  );
  const [cloud, setCloud] = useState(restored?.cloud ?? false);
  const [query, setQuery] = useState(restored?.query ?? "");
  const snapshot = useMemo<Analysis | undefined>(
    () =>
      photo
        ? {
            photo,
            dishHint,
            foods,
            guesses,
            title,
            alternative,
            original,
            portion,
            uncertain,
            points,
            details,
            message,
            // Seen only if the app closes before this check ends.
            stopped: busy ? "The app closed before it was done." : stopped,
            cloud,
            query,
          }
        : undefined,
    [
      photo,
      dishHint,
      foods,
      guesses,
      title,
      alternative,
      original,
      portion,
      uncertain,
      points,
      details,
      message,
      busy,
      stopped,
      cloud,
      query,
    ],
  );
  const active = useRef<AbortController | null>(null);
  function cancel() {
    active.current?.abort();
    active.current = null;
    setBusy("");
  }
  const mounted = useRef(true);
  const picking = useRef(false);
  async function choosePhoto(source: "pick" | "browse") {
    const selectImage = vision?.[source];
    if (!selectImage || picking.current) return;
    picking.current = true;
    setMessage("");
    try {
      const image = await selectImage();
      if (image) await inspect(image);
    } catch {
      if (mounted.current)
        setMessage(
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
    return () => {
      active.current?.abort();
      active.current = null;
      mounted.current = false;
    };
  }, []);
  function select(dish: string) {
    if (dish) setGuesses([]);
    setAlternative(undefined);
    setPortion("");
    setDetails([]);
    setPoints([]);
    setUncertain([]);
    setTitle(dish);
    setCloud(false);
    const raw = estimate(dish, orders);
    setOriginal(undefined);
    if (orders.some((o) => o.title.toLowerCase() === dish.trim().toLowerCase()))
      setFoods(raw);
    else {
      const adjusted = localPortion(dish, raw);
      setFoods(adjusted.foods);
      if (adjusted.note) setPortion(adjusted.note);
      else if (malaysianServing(dish)) setPortion(malaysianServing(dish)!);
      else if (raw.length === 1 && raw[0]!.name === studyFood(dish)?.name) {
        const { amount, basis } = raw[0]!;
        setPortion(
          (amount === basis
            ? "Singapore sample"
            : "Singapore stall reference") +
            ", " +
            amount +
            " g. Adjust to your serving.",
        );
      } else if (raw.length === 1 && knownDish(raw[0]!)) {
        const { unit, grams } = knownDish(raw[0]!)!;
        setPortion(
          "Shown for " +
            servingLabel(unit, 1) +
            ", " +
            grams +
            " g. Adjust to your serving.",
        );
      } else if (
        raw.length === 1 &&
        raw[0]?.source &&
        !menu.includes(dish.trim().toLowerCase())
      )
        setPortion("Shown for 100 g. Choose the amount you ate.");
    }
    setMessage("");
    setQuery("");
  }
  async function inspect(image: string, scanner = scan) {
    if (!image || !mounted.current || active.current) return;
    if (!validHint) return;
    setPhoto(image);
    setGuesses([]);
    select("");
    setStopped("");
    if (scanner) {
      const op = new AbortController();
      active.current = op;
      setBusy("Estimating foods and portions…");
      try {
        const result = await timedScan(
          scanner,
          "plate",
          image,
          op,
          dishHint.trim(),
        );
        if (active.current !== op || op.signal.aborted) return;
        if (result.mode !== "plate") throw Error("Expected meal");
        const adjusted = photoPortion(
          result,
          orders.flatMap((o) => o.foods).filter((f) => !f.batch),
        );
        const { rows, raw } = adjusted;
        setFoods(adjusted.foods);
        if (adjusted.note) setOriginal(raw);
        setCloud(true);
        setTitle(
          result.dish?.trim() ||
            result.items
              .map((i) => i.name)
              .slice(0, 3)
              .join(", "),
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
          setAlternative(candidate);
        setPortion([result.portion, adjusted.note].filter(Boolean).join("\n"));
        setUncertain(result.items.map((i) => i.confidence === "low"));
        setPoints(result.items.map((i) => i.point ?? null));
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
              .join(", ");
          }),
        );
        return;
      } catch (error) {
        if (active.current !== op) return;
        setStopped(
          error instanceof Error && error.message.startsWith("Scan: ")
            ? error.message.slice(6)
            : "The scan service couldn’t be reached.",
        );
        if (login?.resume && !login.resume()) setScan(undefined);
        return;
      } finally {
        if (active.current === op) {
          active.current = null;
          setBusy("");
        }
      }
    }
    await offline(image);
  }
  /** Names the dish on this phone, from the hint or the small classifier. */
  async function offline(image: string) {
    if (active.current) return;
    setStopped("");
    if (dishHint.trim()) {
      const match = [...orders.map((o) => o.title), ...menu].find(
        (d) => d.toLowerCase() === dishHint.trim().toLowerCase(),
      );
      if (match && estimate(match, orders).length) {
        select(match);
      } else {
        setQuery(dishHint.trim());
        setMessage("Choose a matching dish below or enter it manually.");
      }
      return;
    }
    if (!vision?.classify) return;
    const op = new AbortController();
    active.current = op;
    setBusy("Checking on this phone…");
    try {
      const list = await vision.classify(image);
      if (op.signal.aborted) return;
      const supported = list.filter((g) => estimate(g.name, orders).length > 0);
      setGuesses(supported);
      if (list[0] && list[0].score >= 0.4 && supported[0] === list[0]) {
        select(list[0].name);
      } else if (list[0] && list[0].score >= 0.4 && !supported.length) {
        setMessage(
          "Unsure about “" +
            list[0].name +
            "”. No offline nutrition match. Try another name.",
        );
      } else
        setMessage(
          "Not sure which dish this is. " +
            (supported.length ? "Search or choose below." : "Search below."),
        );
    } catch {
      if (!op.signal.aborted)
        setMessage("Device recognition unavailable. Choose a dish below.");
    } finally {
      if (active.current === op) {
        active.current = null;
        setBusy("");
      }
    }
  }
  function analyseWith(scanner: Scanner) {
    setScan(() => scanner);
    void inspect(photo, scanner);
  }
  function restoreOriginal() {
    if (!original) return;
    setFoods(original);
    setOriginal(undefined);
    setPortion("Using original photo estimate.");
  }
  function retake() {
    cancel();
    setPhoto("");
    setDishHint("");
    setThumb(null);
    setMessage("");
    setStopped("");
  }
  return {
    alternative,
    analyseWith,
    busy,
    cancel,
    choosePhoto,
    cloud,
    details,
    dishHint,
    foods,
    guesses,
    estimateOffline: () => void offline(photo),
    inspect,
    message,
    original,
    photo,
    points,
    portion,
    query,
    retake,
    scan,
    select,
    setDishHint,
    setQuery,
    snapshot,
    stopped,
    thumb,
    tryAgain: () => void inspect(photo),
    title,
    uncertain,
    restoreOriginal,
    validHint,
  };
}

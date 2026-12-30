import { useEffect, useRef, useState } from "react";
import { AppState, Text, View } from "react-native";
import { Action, styles as s } from "../../ui/controls";

type Plan = {
  count: number;
  photos: number;
  from?: string;
  to?: string;
  apply: (signal: AbortSignal) => Promise<void>;
};
export type Review = (signal: AbortSignal) => Promise<Plan>;

export function Recovery({
  review,
  label,
  lock,
  done,
}: {
  review: Review;
  label: string;
  lock: (busy: boolean) => void;
  done: (day?: string) => void;
}) {
  const [plan, setPlan] = useState<Plan>(),
    [message, setMessage] = useState("Checking this phone…"),
    [busy, setBusy] = useState(false);
  const active = useRef<AbortController | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    active.current = controller;
    review(controller.signal).then(
      (result) => {
        if (controller.signal.aborted) return;
        setPlan(result);
        setMessage(
          result.count
            ? ""
            : "No new meals found in the shared diary. Check the date, the email you used, or an encrypted backup from your previous phone.",
        );
      },
      () => {
        if (!controller.signal.aborted)
          setMessage(
            "Couldn’t read the device diary. Unlock your phone and try again. Keep the app installed.",
          );
      },
    );
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") return;
      controller.abort();
      setPlan(undefined);
      setMessage("Review expired. Go back and try again.");
    });
    return () => {
      controller.abort();
      sub.remove();
    };
  }, [review]);
  async function apply() {
    const signal = active.current?.signal;
    if (!signal || signal.aborted || !plan || busy) return;
    lock(true);
    setBusy(true);
    try {
      await plan.apply(signal);
      done(plan.to);
    } catch {
      setPlan(undefined);
      setMessage(
        "Copy failed. Review the meals again and check available space. Your original meals stay in the device diary.",
      );
    } finally {
      lock(false);
      setBusy(false);
    }
  }
  return (
    <>
      <Text style={s.title}>Device meals</Text>
      {!!message && (
        <Text style={s.text} accessibilityLiveRegion="polite">
          {message}
        </Text>
      )}
      {!!plan?.count && (
        <>
          <View style={s.card}>
            <Text style={s.heading}>
              {plan.count} {plan.count === 1 ? "meal" : "meals"} and{" "}
              {plan.photos} {plan.photos === 1 ? "photo" : "photos"}
            </Text>
            <Text style={s.text}>
              {plan.from} to {plan.to}
            </Text>
            <Text style={s.note}>Copy to {label}</Text>
          </View>
          <Text style={s.text}>
            These meals were logged while signed out. Only copy them if they’re
            yours. Originals stay in the shared device diary. Existing account
            entries, saved orders and goals stay unchanged.
          </Text>
          <Action
            title={busy ? "Copying…" : "Copy missing meals"}
            disabled={busy}
            onPress={apply}
          />
        </>
      )}
      <Action
        title="Back to diary"
        kind="light"
        disabled={busy}
        onPress={() => done()}
      />
    </>
  );
}

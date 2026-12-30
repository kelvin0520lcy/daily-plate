import { useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import { Action, styles as s } from "../../../ui/controls";
import type { Login } from "../model";

export function ScanUsage({ check }: { check: NonNullable<Login["quota"]> }) {
  const request = useRef<AbortController | null>(null);
  const [message, show] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(
    () => () => {
      request.current?.abort();
      request.current = null;
    },
    [check],
  );
  async function refresh() {
    if (request.current) return;
    const op = new AbortController();
    request.current = op;
    setBusy(true);
    show("");
    const timer = setTimeout(() => op.abort(), 10000);
    try {
      const status = await check(op.signal);
      if (request.current !== op) return;
      show(
        status
          ? Math.max(0, status.limit - status.used) +
              " of " +
              status.limit +
              " scans left today. Resets at midnight in Singapore. The shared monthly cap also applies."
          : "This account has no active scan access.",
      );
    } catch {
      if (request.current === op)
        show(
          "Could not check scan usage. Check your connection or sign in again.",
        );
    } finally {
      clearTimeout(timer);
      if (request.current === op) {
        request.current = null;
        setBusy(false);
      }
    }
  }
  return (
    <View style={{ gap: 6 }}>
      <Action
        kind="light"
        title={busy ? "Checking…" : "Check scan limit"}
        disabled={busy}
        onPress={refresh}
      />
      {!!message && (
        <Text accessibilityLiveRegion="polite" style={s.note}>
          {message}
        </Text>
      )}
    </View>
  );
}

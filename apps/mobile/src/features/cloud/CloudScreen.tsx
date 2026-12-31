import { useEffect, useRef, useState } from "react";
import { AppState, Text, TextInput, View } from "react-native";
import { Action, styles as s } from "../../ui/controls";
import type { Cloud, Report, Resolution } from "./model";

/** A first sync of a large diary takes many requests, each with its own limit. */
const longest = 600000;
const feedback: Record<Report["kind"], string> = {
  ok: "Synced",
  offline:
    "Sync incomplete. Check your connection and available space. Changes stay on this phone for retry.",
  stale: "The diary changed during sync. Retry to check the latest version.",
  locked: "Can’t unlock the cloud copy. Check the sync passphrase and account.",
  login: "Sign out and sign back in to refresh your account session.",
  conflict: "Changes need your review.",
  unavailable:
    "Cloud sync is unavailable on this server. Your diary still works offline.",
  large:
    "Cloud sync is full. Your diary stays on this phone. Keep an encrypted backup.",
  erased:
    "Cloud data was deleted on another device. Sync stopped. Your local diary is unchanged.",
  deleted: "Cloud copy deleted. Local diaries and exported backups remain.",
  storage:
    "Couldn’t remember the sync passphrase. Check secure storage before enabling again.",
};
export function status(result: Report) {
  return result.kind === "ok"
    ? "Synced at " + new Date().toLocaleTimeString()
    : feedback[result.kind];
}
export function useAutomatic(
  cloud: Cloud | undefined,
  home: boolean,
  refresh: () => void,
) {
  const [message, report] = useState("");
  useEffect(() => {
    if (!home || !cloud?.enabled()) return;
    let active: AbortController | undefined;
    const stop = () => {
      active?.abort();
      active = undefined;
    };
    async function run() {
      if (
        active ||
        !cloud?.enabled() ||
        AppState.currentState === "background" ||
        AppState.currentState === "inactive"
      )
        return;
      const job = new AbortController();
      active = job;
      const timeout = setTimeout(() => job.abort(), longest);
      try {
        const result = await cloud.run(job.signal);
        if (active === job) {
          report(job.signal.aborted ? feedback.offline : status(result));
          refresh();
        }
      } catch {
        if (active === job) report(feedback.offline);
      } finally {
        clearTimeout(timeout);
        if (active === job) active = undefined;
      }
    }
    const later = setTimeout(run, 900),
      timer = setInterval(run, 45000);
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") void run();
      else stop();
    });
    return () => {
      stop();
      clearInterval(timer);
      clearTimeout(later);
      sub.remove();
    };
  }, [cloud, home, refresh]);
  return { message, report };
}
export function CloudScreen({
  cloud,
  lock,
  update,
  initial = "",
}: {
  cloud: Cloud;
  lock: (b: boolean) => void;
  update: (text: string) => void;
  initial?: string;
}) {
  const [password, set] = useState(""),
    [again, repeat] = useState(""),
    [word, type] = useState("");
  const [confirm, confirming] = useState(false),
    [busy, working] = useState(false),
    [notice, show] = useState(initial);
  const [pending, review] = useState<Extract<Report, { kind: "conflict" }>>();
  const active = useRef<AbortController | null>(null);
  const secret = useRef<string | undefined>(undefined);
  const enabled = cloud.enabled();
  function clear() {
    secret.current = undefined;
    set("");
    repeat("");
    type("");
    review(undefined);
    confirming(false);
  }
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active") {
        active.current?.abort();
        clear();
      }
    });
    return () => {
      active.current?.abort();
      secret.current = undefined;
      sub.remove();
    };
  }, []);
  function notify(text: string) {
    show(text);
    update(text);
  }
  async function start(choice?: Resolution["choice"]) {
    if (active.current) return;
    const job = new AbortController();
    active.current = job;
    working(true);
    lock(true);
    const timeout = setTimeout(() => job.abort(), longest);
    if (!enabled && !choice && !confirm) secret.current = password;
    set("");
    repeat("");
    type("");
    try {
      const decision =
        choice && pending
          ? {
              revision: pending.revision,
              generation: pending.generation,
              choice,
            }
          : undefined;
      const result = confirm
        ? await cloud.erase(job.signal)
        : await cloud.run(job.signal, secret.current, decision);
      if (!job.signal.aborted && result.kind === "conflict") review(result);
      else clear();
      notify(
        job.signal.aborted
          ? "Interrupted. Check cloud status before retrying."
          : status(result),
      );
    } catch {
      clear();
      notify(feedback.offline);
    } finally {
      active.current = null;
      clearTimeout(timeout);
      working(false);
      lock(false);
    }
  }
  const input = (
    label: string,
    value: string,
    change: (value: string) => void,
    hidden = true,
  ) => (
    <TextInput
      accessibilityLabel={label}
      placeholder={label}
      value={value}
      onChangeText={change}
      secureTextEntry={hidden}
      autoCorrect={false}
      autoCapitalize="none"
      autoComplete="off"
      importantForAutofill="no"
      style={s.field}
      maxLength={128}
    />
  );
  return (
    <>
      <Text style={s.kicker}>{enabled ? "Automatic sync on" : "Sync off"}</Text>
      {!!notice && (
        <Text accessibilityLiveRegion="polite" style={s.text}>
          {notice}
        </Text>
      )}
      {busy ? (
        <Text style={s.text}>Checking cloud data…</Text>
      ) : confirm ? (
        <>
          <Text style={s.heading}>Delete the encrypted cloud copy?</Text>
          <Text style={s.text}>
            Sync will stop. All phones keep their local entries. The server copy
            cannot be recovered in the app. Exported backups and your sign-in
            stay intact. Type DELETE to confirm.
          </Text>
          {input("Type DELETE", word, type, false)}
          <Action
            kind="danger"
            title="Confirm cloud deletion"
            disabled={word !== "DELETE"}
            onPress={() => start()}
          />
          <Action title="Keep cloud copy" kind="light" onPress={clear} />
        </>
      ) : pending ? (
        <>
          <Text style={s.text}>
            Choose which version to keep for all conflicts below. Other changes
            merge automatically. A deletion removes the item on synced phones.
          </Text>
          {pending.conflicts.map((text, i) => (
            <View style={s.card} key={i}>
              <Text style={s.text}>{text}</Text>
            </View>
          ))}
          <Action
            title="Use phone for conflicts"
            onPress={() => start("phone")}
          />
          <Action
            title="Use cloud for conflicts"
            kind="light"
            onPress={() => start("cloud")}
          />
          <Action title="Decide later" kind="light" onPress={clear} />
        </>
      ) : (
        <>
          {enabled ? (
            <>
              <Text style={s.text}>
                Sync runs on Home while online. Offline changes wait for the
                next check. Deleting a meal or saved order also removes it from
                synced diaries.
              </Text>
              <Action title="Sync now" onPress={() => start()} />
              <Action
                title="Turn off on this phone"
                kind="light"
                onPress={() => {
                  try {
                    cloud.pause();
                    notify("Sync off. Your cloud copy remains.");
                  } catch {
                    notify("Couldn’t turn off sync. Retry before leaving.");
                  }
                }}
              />
            </>
          ) : (
            <>
              <Text style={s.text}>
                Merge this account’s existing meals, photos, saved orders,
                spending, goals and profile with an encrypted copy on Supabase
                in Singapore. Changes and deletions sync automatically on Home.
                The shared diary stays local.
              </Text>
              <Text style={s.note}>
                Use the same separate passphrase on each phone, at least 12
                characters. It’s remembered on this device until you sign out or
                turn sync off. Save it in a password manager. We can’t recover
                it.
              </Text>
              {input("Sync passphrase", password, set)}
              {input("Repeat sync passphrase", again, repeat)}
              {!!again && again !== password && (
                <Text style={s.note}>Passphrases must match.</Text>
              )}
              <Action
                title="Enable encrypted sync"
                disabled={password.trim().length < 12 || password !== again}
                onPress={() => start()}
              />
            </>
          )}
          <Text style={s.note}>
            Keep a separate encrypted backup. Sync stores only the latest
            version. Enabling it again after deletion can create a new cloud
            copy from this phone.
          </Text>
          <Action
            kind="light"
            title="Delete cloud copy"
            onPress={() => {
              clear();
              confirming(true);
            }}
          />
        </>
      )}
    </>
  );
}

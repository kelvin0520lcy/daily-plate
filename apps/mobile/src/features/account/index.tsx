import { useEffect, useRef, useState } from "react";
import { AppState, Text, TextInput } from "react-native";
import { Action, styles as s } from "../../ui/controls";

export interface Accounts {
  label?: string;
  enter: (
    email: string,
    password: string,
    allow: boolean,
    signal: AbortSignal,
  ) => Promise<void>;
  leave: () => void;
}
export function Account({
  account,
  lock,
}: {
  account: Accounts;
  lock: (busy: boolean) => void;
}) {
  const [email, setEmail] = useState(""),
    [password, setPassword] = useState("");
  const [allow, toggle] = useState(false),
    [busy, working] = useState(false),
    [error, report] = useState("");
  const active = useRef<AbortController | null>(null);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active") {
        active.current?.abort();
        setPassword("");
      }
    });
    return () => {
      active.current?.abort();
      sub.remove();
    };
  }, []);
  async function enter() {
    if (active.current) return;
    const request = new AbortController();
    active.current = request;
    const timer = setTimeout(() => request.abort(), 15000);
    report("");
    working(true);
    lock(true);
    setPassword("");
    try {
      await account.enter(email, password, allow, request.signal);
    } catch {
      report(
        "Couldn’t open the diary. Check your confirmed account, connection and device storage. Your current diary is unchanged.",
      );
    } finally {
      clearTimeout(timer);
      active.current = null;
      working(false);
      lock(false);
    }
  }
  return (
    <>
      <Text style={s.title}>
        {account.label ? "Account diary" : "Open a private diary"}
      </Text>
      {account.label ? (
        <>
          <Text style={s.heading}>{account.label}</Text>
          <Text style={s.text}>
            This diary stays on this phone. Sign out before sharing it. Signing
            out closes this diary and returns to the shared device diary. Sign
            in again online to reopen it.
          </Text>
          <Action
            title="Sign out on this device"
            onPress={() => {
              try {
                account.leave();
              } catch {
                report(
                  "Couldn’t sign out. Unlock your device and retry before sharing it.",
                );
              }
            }}
          />
        </>
      ) : (
        <>
          <Text style={s.text}>
            Use your confirmed pilot login. Each account has a separate diary on
            this phone. Your shared device diary stays here. Opening this diary
            signs out of any existing scan session.
          </Text>
          <TextInput
            accessibilityLabel="Email"
            placeholder="Email"
            style={s.field}
            value={email}
            onChangeText={setEmail}
            editable={!busy}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
          />
          <TextInput
            accessibilityLabel="Password"
            placeholder="Password"
            style={s.field}
            value={password}
            onChangeText={setPassword}
            editable={!busy}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
          />
          <Action
            kind="light"
            disabled={busy}
            title={"Automatic GPT analysis · " + (allow ? "On" : "Off")}
            onPress={() => toggle(!allow)}
          />
          <Text style={s.note}>
            When enabled, new meal photos go to OpenAI via Supabase for
            analysis. Existing meals and photos stay local. You stay signed in
            offline until you sign out.
          </Text>
          <Action
            disabled={busy || !email.trim() || !password}
            title={busy ? "Opening…" : "Open account diary"}
            onPress={enter}
          />
        </>
      )}
      {!!error && (
        <Text accessibilityRole="alert" style={s.note}>
          {error}
        </Text>
      )}
      <Text style={s.note}>
        No cloud sync yet. Create an encrypted backup before changing phones or
        reinstalling.
      </Text>
    </>
  );
}

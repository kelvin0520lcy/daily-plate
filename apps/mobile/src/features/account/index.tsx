import type { Review } from "./Recovery";
export { Recovery } from "./Recovery";
import { signupWarning, validName } from "./model";
import { useEffect, useRef, useState } from "react";
import { AppState, Text, TextInput } from "react-native";
import { Action, styles as s } from "../../ui/controls";

export interface Accounts {
  label?: string;
  review?: Review;
  register?: (
    email: string,
    password: string,
    name: string,
    signal: AbortSignal,
  ) => Promise<void>;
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
  const [signup, mode] = useState(false),
    [name, rename] = useState(""),
    [notice, message] = useState("");
  const [email, setEmail] = useState(""),
    [password, setPassword] = useState("");
  const [allow, toggle] = useState(false),
    [busy, working] = useState(false),
    [error, report] = useState("");
  const warning = signup ? signupWarning(password, name, email) : "";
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
    message("");
    working(true);
    lock(true);
    setPassword("");
    try {
      if (signup && account.register) {
        await account.register(email, password, name, request.signal);
        if (!request.signal.aborted) {
          mode(false);
          rename("");
          toggle(false);
          message(
            "Check your email for a confirmation link, then return here to sign in. If you already have an account, sign in directly.",
          );
        }
      } else await account.enter(email, password, allow, request.signal);
    } catch {
      report(
        signup
          ? "Couldn’t register. Check the email and password or try again later."
          : "Couldn’t open the diary. Check your confirmed account, connection and device storage. Your current diary is unchanged.",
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
        {account.label
          ? "Account diary"
          : signup
            ? "Create an account"
            : "Welcome back"}
      </Text>
      {account.label ? (
        <>
          <Text style={s.heading}>{account.label}</Text>
          <Text style={s.text}>
            Signing out stops sync on this phone. Your local diary is retained.
            Signing out closes this diary and returns to the shared device
            diary. Sign in again online to reopen it.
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
          {!!notice && (
            <Text accessibilityLiveRegion="polite" style={s.text}>
              {notice}
            </Text>
          )}
          {signup ? (
            <>
              <Text style={s.note}>
                Choose a display name using 2–30 letters, numbers, underscores
                or hyphens. Your email and username are stored with Supabase
                Auth.
              </Text>
              <TextInput
                accessibilityLabel="Username"
                placeholder="Username"
                style={s.field}
                value={name}
                onChangeText={rename}
                editable={!busy}
                autoCapitalize="none"
                autoCorrect={false}
              />
            </>
          ) : (
            <Text style={s.note}>
              Open your diary on this phone. Meals logged while signed out stay
              in the device diary until you choose to copy them.
            </Text>
          )}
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
          {!!warning && (
            <Text accessibilityLiveRegion="polite" style={s.note}>
              {warning}
            </Text>
          )}
          {!signup && (
            <>
              <Action
                kind="light"
                disabled={busy}
                title={"Automatic GPT analysis · " + (allow ? "On" : "Off")}
                onPress={() => toggle(!allow)}
              />
              <Text style={s.note}>
                When enabled, new meal photos go to OpenAI via Supabase. Pilot
                access is required. Signing in replaces the previous scan
                session.
              </Text>
            </>
          )}
          <Action
            disabled={
              busy ||
              !email.trim() ||
              !password ||
              (signup && (!validName(name) || !!warning))
            }
            title={
              busy ? "Please wait…" : signup ? "Create account" : "Sign in"
            }
            onPress={enter}
          />
          {account.register && (
            <Action
              kind="light"
              disabled={busy}
              title={signup ? "Back to sign in" : "Sign up"}
              onPress={() => {
                mode(!signup);
                setPassword("");
                report("");
                message("");
                toggle(false);
              }}
            />
          )}
        </>
      )}
      {!!error && (
        <Text accessibilityRole="alert" style={s.note}>
          {error}
        </Text>
      )}
      <Text style={s.note}>
        Choose Cloud sync in Settings after sign-in. Keep an encrypted backup
        before changing phones or reinstalling.
      </Text>
    </>
  );
}

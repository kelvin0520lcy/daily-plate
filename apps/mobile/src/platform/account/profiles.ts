import { signupWarning, validName } from "../../features/account/model";
export const testing = "https://quvnezsmmuzcgswteott.supabase.co";
export interface Profile {
  id: string;
  label: string;
  token: string;
  syncToken?: string;
  syncSecret?: string;
  instance: string;
}
interface Store {
  read(): string | null;
  write(value: string): void;
}
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;

export function locationFor(owner?: string) {
  if (owner === undefined)
    return { name: "daily-plate.db", slot: "daily-plate.database.v1" };
  if (!uuid.test(owner)) throw Error("Invalid account");
  return {
    name: "plate-" + owner + ".db",
    slot: "daily-plate.database.v1." + owner,
  };
}

export function profiles(storage: Store) {
  function current(): Profile | undefined {
    const raw = storage.read();
    if (!raw) return;
    const value = JSON.parse(raw);
    if (
      typeof value?.id !== "string" ||
      typeof value.label !== "string" ||
      !value.label ||
      typeof value.token !== "string" ||
      (value.syncToken !== undefined && typeof value.syncToken !== "string") ||
      (value.syncSecret !== undefined &&
        typeof value.syncSecret !== "string") ||
      typeof value.instance !== "string" ||
      !value.instance
    )
      throw Error("Unreadable account");
    locationFor(value.id);
    return value;
  }
  function activate(profile: Profile) {
    locationFor(profile.id);
    storage.write(JSON.stringify(profile));
  }
  return {
    current,
    activate,
    clear: () => storage.write(""),
    vault({ id, instance }: Profile) {
      function active() {
        const now = current();
        if (!now || now.instance !== instance || now.id !== id)
          throw Error("Account changed");
        return now;
      }
      return {
        owner: id,
        read: () => active().token,
        write: (token: string) =>
          activate({ ...active(), token, syncToken: undefined }),
        readAuth: () => {
          const p = active();
          return p.token || p.syncToken || "";
        },
        rotate: (token: string) => {
          const p = active();
          activate(p.token ? { ...p, token } : { ...p, syncToken: token });
        },
        disableScan: () => {
          const p = active();
          activate({ ...p, token: "", syncToken: p.token || p.syncToken });
        },
        secret: () => active().syncSecret ?? "",
        saveSecret: (syncSecret: string) =>
          activate({ ...active(), syncSecret }),
      };
    },
  };
}
export function confirmed(user?: {
  id?: unknown;
  email?: unknown;
  is_anonymous?: unknown;
  email_confirmed_at?: unknown;
  user_metadata?: { username?: unknown };
}) {
  if (
    typeof user?.id !== "string" ||
    !uuid.test(user.id) ||
    user.is_anonymous !== false ||
    !user.email_confirmed_at ||
    typeof user.email !== "string" ||
    !user.email.includes("@")
  )
    throw Error("Confirmed account required");
  const name = user.user_metadata?.username;
  return {
    id: user.id,
    label:
      (typeof name === "string" && validName(name) ? name.trim() + " (" : "") +
      user.email.slice(0, 1) +
      "•••" +
      user.email.slice(user.email.lastIndexOf("@")) +
      (typeof name === "string" && validName(name) ? ")" : ""),
  };
}
export async function authenticateProfile(
  key: string,
  email: string,
  password: string,
  allow: boolean,
  signal: AbortSignal,
  instance: () => string,
  send: typeof fetch = fetch,
): Promise<Profile> {
  if (!key.startsWith("sb_publishable_")) throw Error("Unavailable");
  const response = await send(testing + "/auth/v1/token?grant_type=password", {
    method: "POST",
    redirect: "error",
    headers: { "Content-Type": "application/json", apikey: key },
    signal,
    body: JSON.stringify({ email: email.trim(), password }),
  });
  if (!response.ok) throw Error("Authentication unavailable");
  const data = await response.json();
  if (
    signal.aborted ||
    typeof data.access_token !== "string" ||
    !data.access_token ||
    typeof data.refresh_token !== "string" ||
    !data.refresh_token
  )
    throw Error("No session");
  return {
    ...confirmed(data.user),
    instance: instance(),
    token: allow ? data.refresh_token : "",
    ...(!allow ? { syncToken: data.refresh_token } : {}),
  };
}

export async function registerProfile(
  key: string,
  email: string,
  password: string,
  name: string,
  signal: AbortSignal,
  send: typeof fetch = fetch,
) {
  if (
    !key.startsWith("sb_publishable_") ||
    !validName(name) ||
    signupWarning(password, name, email) ||
    !email.trim() ||
    signal.aborted
  )
    throw Error("Invalid details");
  const response = await send(testing + "/auth/v1/signup", {
    method: "POST",
    redirect: "error",
    headers: { "Content-Type": "application/json", apikey: key },
    signal,
    body: JSON.stringify({
      email: email.trim(),
      password,
      data: { username: name.trim() },
    }),
  });
  if (signal.aborted || !response.ok) throw Error("Registration unavailable");
}

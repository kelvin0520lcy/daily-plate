import "./pilotEnv";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { Startup } from "../src/bootstrap/Startup";
import { accounts } from "../src/platform/session";
import { locationFor } from "../src/platform/account/profiles";

const mockStore = new Map<string, string>();
const mockFiles = new Map<string, import("node:sqlite").DatabaseSync>();
// Simulated native bridge only. Java and Swift interoperability run separately.
jest.mock("../src/platform/backup/secureFiles", () => ({
  cipher: {
    seal: async (text: string) => new TextEncoder().encode(text),
    open: async (bytes: Uint8Array) => new TextDecoder().decode(bytes),
  },
}));
const mockClose = jest.fn();
jest.mock("expo-constants", () => ({
  nativeAppVersion: "0.13.0",
  nativeBuildVersion: "14",
}));
jest.mock("expo-font", () => ({ useFonts: () => [true] }));
jest.mock("../src/platform/camera/NativeCamera", () => ({}));
jest.mock("../src/platform/camera/vision", () => ({}));
jest.mock("../src/platform/camera/photo", () => ({ discardPhotos: jest.fn() }));
jest.mock("../src/platform/backup/files", () => ({
  archive: (_: unknown, reset: unknown) => ({ reset }),
}));
jest.mock("expo-secure-store", () => ({
  getItem: (k: string) => mockStore.get(k) ?? null,
  getItemAsync: async (k: string) => mockStore.get(k) ?? null,
  setItem: (k: string, v: string) => mockStore.set(k, v),
  setItemAsync: async (k: string, v: string) => mockStore.set(k, v),
  deleteItemAsync: async (k: string) => mockStore.delete(k),
}));
jest.mock("expo-crypto", () => ({
  randomUUID: () => jest.requireActual("node:crypto").randomUUID(),
  getRandomBytesAsync: async (n: number) =>
    jest.requireActual("node:crypto").randomBytes(n),
}));
jest.mock("expo-file-system", () => ({
  File: class {
    path: string;
    constructor(path: string) {
      this.path = path;
    }
    get exists() {
      return mockFiles.has(this.path.split("/").at(-1)!);
    }
  },
}));
jest.mock("expo-sqlite", () => ({
  defaultDatabaseDirectory: "/synthetic",
  deleteDatabaseSync: (name: string) => {
    mockFiles.get(name)?.close();
    mockFiles.delete(name);
  },
  openDatabaseSync: (name: string) => {
    const db =
      mockFiles.get(name) ??
      new (jest.requireActual("node:sqlite").DatabaseSync)(":memory:");
    mockFiles.set(name, db);
    return {
      execSync: (sql: string) => db.exec(sql),
      closeSync: () => {
        db.exec("PRAGMA query_only=OFF");
        mockClose(name);
      },
      getFirstSync: (sql: string, ...args: unknown[]) =>
        sql === "PRAGMA cipher_version"
          ? { cipher_version: "stub" }
          : (db.prepare(sql).get(...args) ?? null),
      getAllSync: (sql: string, ...args: unknown[]) =>
        db.prepare(sql).all(...args),
      runSync: (sql: string, ...args: unknown[]) =>
        db.prepare(sql).run(...args),
    };
  },
}));
const press = async (name: string) =>
  fireEvent.press(await screen.findByRole("button", { name }));
const type = async (name: string, value: string) =>
  fireEvent.changeText(screen.getByLabelText(name), value);
async function signIn(email: string) {
  await press("Settings");
  await press("Sign in");
  await type("Email", email);
  await type("Password", "synthetic");
  await press("Sign in");
  await screen.findByText(/Private diary/);
}
async function leave() {
  await press("Settings");
  await press("Account & privacy");
  await press("Sign out on this device");
  await screen.findByText("Add your first meal today");
}
test("real screens keep meals private across A, device, B, A and reset", async () => {
  const original = global.fetch;
  const ids = [
    "00000000-0000-4000-8000-000000000001",
    "00000000-0000-4000-8000-000000000002",
  ];
  global.fetch = jest.fn(async (_url, init) => {
    const { email } = JSON.parse(String(init?.body));
    return {
      ok: true,
      json: async () => ({
        user: {
          email,
          id: ids[email.startsWith("a") ? 0 : 1],
          is_anonymous: false,
          email_confirmed_at: "today",
        },
        access_token: "synthetic",
        refresh_token: "synthetic",
      }),
    } as Response;
  });
  try {
    await render(<Startup />);
    await signIn("a@example.invalid");
    await press("Add meal");
    await press("Search or type");
    await type("Food 1 name", "Private toast");
    await type("Food 1 label grams", "100");
    await type("Food 1 eaten grams", "100");
    await type("Food 1 Energy", "134");
    await type("Food 1 Protein", "3");
    await press("Review meal");
    await press("Add to today");
    await screen.findAllByText("134 kcal");
    await leave();
    expect(accounts.current()).toBeUndefined();
    await signIn("b@example.invalid");
    expect(screen.queryByText("134 kcal")).toBeNull();
    await leave();
    await signIn("a@example.invalid");
    await screen.findAllByText("134 kcal");
    expect(
      new Set(
        [undefined, ...ids].map((id) => mockStore.get(locationFor(id).slot)),
      ).size,
    ).toEqual(3);
    await press("Settings");
    await press("Backup & restore");
    await press("Reset local data");
    await type("Type ERASE to confirm", "ERASE");
    await press("Erase current diary");
    await screen.findByText("Add your first meal today");
    expect(mockFiles.has(locationFor(ids[0]).name)).toBe(false);
    expect(mockStore.has(locationFor(ids[0]).slot)).toBe(false);
    expect(mockFiles.has(locationFor(ids[1]).name)).toBe(true);
    expect(mockFiles.has(locationFor().name)).toBe(true);
    expect(mockClose).toHaveBeenCalledTimes(6);
    expect(global.fetch).toHaveBeenCalledTimes(3);
    await press("Add meal");
    await press("Search or type");
    await type("Food 1 name", "Device rice");
    await type("Food 1 label grams", "100");
    await type("Food 1 eaten grams", "100");
    await type("Food 1 Energy", "222");
    await type("Food 1 Protein", "6");
    await press("Review meal");
    await press("Add to today");
    await signIn("b@example.invalid");
    await press("Find missing meals");
    await press("Back to diary");
    expect(screen.queryByText("222 kcal")).toBeNull();
    await press("Find missing meals");
    await press("Copy missing meals");
    await screen.findAllByText("222 kcal");
    await press("Settings");
    await press("Account & privacy");
    await press("Sign out on this device");
    await screen.findAllByText("222 kcal");
    await signIn("b@example.invalid");
    await screen.findAllByText("222 kcal");
    await press("Settings");
    await press("Find missing meals");
    await screen.findByText(/No new meals found/);
    expect(global.fetch).toHaveBeenCalledTimes(5);
    let revision = 0,
      epoch = 0,
      payload: string | null = null;
    jest.mocked(global.fetch).mockImplementation(async (url, init) => {
      if (String(url).includes("/token"))
        return {
          ok: true,
          json: async () => ({
            access_token: "access",
            refresh_token: "new",
            user: {
              id: ids[1],
              email: "b@example.invalid",
              is_anonymous: false,
              email_confirmed_at: "today",
            },
          }),
        } as Response;
      const command = JSON.parse(String(init?.body));
      if (command.action !== "read") {
        expect(command.expected).toBe(revision);
        revision++;
        if (command.action === "erase") epoch++;
        payload = command.body;
      }
      return {
        ok: true,
        json: async () => ({
          status: "ok",
          revision,
          epoch,
          payload:
            command.action === "read" && revision !== command.expected
              ? payload
              : null,
        }),
      } as Response;
    });
    await press("Back to diary");
    await press("Settings");
    await press("Cloud sync");
    await type("Sync passphrase", "synthetic only");
    await type("Repeat sync passphrase", "synthetic only");
    await press("Enable encrypted sync");
    expect(payload).toBeTruthy();
    expect(accounts.current()?.token).toBe("");
    await press("Back");
    await press("Backup & restore");
    await press("Reset local data");
    await type("Type ERASE to confirm", "ERASE");
    await press("Erase current diary");
    await signIn("b@example.invalid");
    expect(screen.queryByText("222 kcal")).toBeNull();
    await press("Settings");
    await press("Cloud sync");
    await type("Sync passphrase", "synthetic only");
    await type("Repeat sync passphrase", "synthetic only");
    await press("Enable encrypted sync");
    await press("Delete cloud copy");
    await type("Type DELETE", "DELETE");
    await press("Confirm cloud deletion");
    expect(payload).toBeNull();
    expect(epoch).toBe(1);
    await press("Back");
    await press("Back");
    await screen.findAllByText("222 kcal");
  } finally {
    global.fetch = original;
    for (const db of mockFiles.values()) db.close();
  }
});

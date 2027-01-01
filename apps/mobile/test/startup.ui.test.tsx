import { fireEvent, render, screen } from "@testing-library/react-native";
import { Startup } from "../src/bootstrap/Startup";
import { locationFor } from "../src/platform/account/profiles";

const mockKeys = new Map<string, string>();
const mockFile = new (jest.requireActual("node:sqlite").DatabaseSync)(
  ":memory:",
);
/** Makes one step of opening the diary fail. */
let mockFault: "keystore" | "read" | "write" | "account" | undefined;
jest.mock("expo-constants", () => ({
  nativeAppVersion: "9.9.9",
  nativeBuildVersion: "99",
}));
jest.mock("expo-font", () => ({ useFonts: () => [true] }));
jest.mock("../src/platform/camera/NativeCamera", () => ({}));
jest.mock("../src/platform/camera/vision", () => ({}));
jest.mock("../src/platform/camera/photo", () => ({ discardPhotos: jest.fn() }));
jest.mock("../src/platform/backup/secureFiles", () => ({}));
jest.mock("../src/platform/backup/files", () => ({ archive: () => ({}) }));
jest.mock("expo-secure-store", () => ({
  getItem: () => {
    if (mockFault === "account") throw Error("synthetic");
    return null;
  },
  getItemAsync: async (slot: string) => {
    if (mockFault === "keystore") throw Error("synthetic");
    return mockKeys.get(slot) ?? null;
  },
}));
jest.mock("expo-crypto", () => ({ randomUUID: () => "id" }));
jest.mock("expo-file-system", () => ({
  File: class {
    exists = true;
  },
}));
jest.mock("expo-sqlite", () => ({
  defaultDatabaseDirectory: "/synthetic",
  openDatabaseSync: () => ({
    execSync: (sql: string) => {
      if (mockFault === "write" && sql.includes("CREATE TABLE"))
        throw Error("database or disk is full");
      mockFile.exec(sql);
    },
    closeSync: jest.fn(),
    getFirstSync: (sql: string, ...args: unknown[]) => {
      if (sql === "PRAGMA cipher_version") return { cipher_version: "stub" };
      if (mockFault === "read" && sql.includes("sqlite_master"))
        throw Error("file is not a database");
      return mockFile.prepare(sql).get(...args) ?? null;
    },
    getAllSync: (sql: string, ...args: unknown[]) =>
      mockFile.prepare(sql).all(...args),
    runSync: (sql: string, ...args: unknown[]) =>
      mockFile.prepare(sql).run(...args),
  }),
}));

async function shows(title: string, code: string) {
  expect(await screen.findByText(title)).toBeTruthy();
  expect(
    screen.getByText("Error: " + code + ". Version 9.9.9 (Build 99)."),
  ).toBeTruthy();
  expect(screen.getByText(/Don’t uninstall the app/)).toBeTruthy();
}
const retry = () =>
  fireEvent.press(screen.getByRole("button", { name: "Retry" }));

test("each startup problem is explained, and Retry opens the diary once it is gone", async () => {
  await render(<Startup />);
  await shows("Diary key missing", "key-missing");

  mockKeys.set(locationFor().slot, "ab".repeat(32));
  mockFault = "keystore";
  await retry();
  await shows("Diary locked", "key-unreadable");

  mockFault = "account";
  await retry();
  await shows("Couldn’t open your diary", "unknown");

  mockFault = "read";
  await retry();
  await shows("Couldn’t read your diary", "unreadable");

  mockFault = "write";
  await retry();
  await shows("Diary update didn’t finish", "update");
  expect(mockFile.prepare("PRAGMA user_version").get().user_version).toBe(0);

  mockFault = undefined;
  mockFile.exec("PRAGMA user_version=999");
  await retry();
  await shows("Update Daily Plate", "newer");

  mockFile.exec("PRAGMA user_version=0");
  await retry();
  expect(await screen.findByText("Add your first meal today")).toBeTruthy();
});

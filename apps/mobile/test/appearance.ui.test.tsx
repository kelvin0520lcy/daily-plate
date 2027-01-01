import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
} from "@testing-library/react-native";
import { AppState, type AppStateStatus } from "react-native";
import { SettingsScreen } from "../src/features/settings";
import type { AppearanceSetting } from "../src/features/settings/model";

let mockSaved: string | undefined;
let mockFault = false;
jest.mock("expo-file-system", () => ({
  Paths: { document: "/synthetic" },
  File: class {
    get exists() {
      return mockSaved !== undefined;
    }
    textSync() {
      if (mockFault) throw Error("synthetic");
      return mockSaved;
    }
    write(text: string) {
      if (mockFault) throw Error("synthetic");
      mockSaved = text;
    }
  },
}));

const mockShow = jest.fn();
jest.mock("react-native/Libraries/Utilities/Appearance", () => ({
  getColorScheme: () => "light",
  setColorScheme: (mode: string) => mockShow(mode),
}));
beforeEach(() => {
  mockSaved = undefined;
  mockFault = false;
  mockShow.mockClear();
});

/** What a fresh start of the app reads and shows. */
function start() {
  let app!: typeof import("../src/platform/appearance");
  jest.isolateModules(() => {
    app = jest.requireActual("../src/platform/appearance");
  });
  app.applyAppearance();
  return app.appearance;
}
const settings = (appearance: AppearanceSetting) =>
  render(
    <SettingsScreen
      version="1"
      syncMessage=""
      appearance={appearance}
      open={jest.fn()}
    />,
  );
const choice = (name: string) =>
  screen.getByRole("button", { name: "Appearance, " + name });

test("follows the phone until a mode is chosen, then keeps it after a restart", async () => {
  const first = start();
  expect(first.read()).toBe("system");
  expect(mockShow).not.toHaveBeenCalled();

  await settings(first);
  expect(choice("System")).toBeSelected();
  await fireEvent.press(choice("Dark"));
  expect(choice("Dark")).toBeSelected();
  expect(choice("System")).not.toBeSelected();
  expect(mockShow).toHaveBeenLastCalledWith("dark");

  mockShow.mockClear();
  const second = start();
  expect(second.read()).toBe("dark");
  expect(mockShow).toHaveBeenLastCalledWith("dark");

  second.choose("system");
  expect(mockShow).toHaveBeenLastCalledWith("unspecified");
  expect(start().read()).toBe("system");
});

test("an unreadable or unknown choice follows the phone", () => {
  mockSaved = "sepia";
  expect(start().read()).toBe("system");
  mockSaved = "dark";
  mockFault = true;
  expect(start().read()).toBe("system");
});

test("a choice that can't be saved still applies and says so", async () => {
  await settings(start());
  mockFault = true;
  await fireEvent.press(choice("Light"));
  expect(mockShow).toHaveBeenLastCalledWith("light");
  expect(screen.getByText(/Couldn’t save this choice/)).toBeTruthy();
  mockFault = false;
  await fireEvent.press(choice("Light"));
  expect(screen.queryByText(/Couldn’t save this choice/)).toBeNull();
});

test("the choice is set again when the app comes back to the front", async () => {
  mockSaved = "dark";
  let change: ((state: AppStateStatus) => void) | undefined;
  jest.spyOn(AppState, "addEventListener").mockImplementation((_, listener) => {
    change = listener as typeof change;
    return { remove: jest.fn() } as never;
  });
  const { useAppearance } = jest.requireActual<
    typeof import("../src/bootstrap/useAppearance")
  >("../src/bootstrap/useAppearance");
  expect(mockShow).toHaveBeenCalledTimes(1);
  await renderHook(() => useAppearance());
  await act(async () => change?.("background"));
  expect(mockShow).toHaveBeenCalledTimes(1);
  await act(async () => change?.("active"));
  expect(mockShow).toHaveBeenCalledTimes(2);
  expect(mockShow).toHaveBeenLastCalledWith("dark");
});

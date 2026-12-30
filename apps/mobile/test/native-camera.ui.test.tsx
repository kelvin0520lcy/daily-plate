import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { AppState, Linking, type AppStateStatus } from "react-native";
import { NativeCamera } from "../src/platform/camera/NativeCamera";

const mockRefresh = jest.fn(async () => {});
jest.mock("../src/platform/camera/photo", () => ({ capture: jest.fn() }));
jest.mock("expo-camera", () => ({
  CameraView: () => null,
  useCameraPermissions: () => [
    { granted: false, canAskAgain: false },
    jest.fn(),
    mockRefresh,
  ],
}));

test("a refused camera links to phone settings and checks again on return", async () => {
  const open = jest.spyOn(Linking, "openSettings").mockResolvedValue();
  let changed: (state: AppStateStatus) => void = () => {};
  jest.spyOn(AppState, "addEventListener").mockImplementation((_, listen) => {
    changed = listen as typeof changed;
    return { remove() {} } as ReturnType<typeof AppState.addEventListener>;
  });
  await render(<NativeCamera />);
  await act(async () => {
    fireEvent.press(
      screen.getByRole("button", { name: "Open phone settings" }),
    );
  });
  expect(open).toHaveBeenCalled();
  await act(async () => changed("background"));
  expect(mockRefresh).not.toHaveBeenCalled();
  await act(async () => changed("active"));
  await waitFor(() => expect(mockRefresh).toHaveBeenCalledTimes(1));
});

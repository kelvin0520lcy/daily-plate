import { render, fireEvent, screen, act } from "@testing-library/react-native";
import { CloudScreen, useAutomatic } from "../src/features/cloud";
import type { Cloud } from "../src/features/cloud/model";
const press = async (name: string) =>
  fireEvent.press(screen.getByRole("button", { name }));
const type = async (name: string, value: string) =>
  fireEvent.changeText(screen.getByLabelText(name), value);
const setup = async (enabled = false) => {
  const cloud = {
    enabled: () => enabled,
    pause: jest.fn(),
    run: jest.fn().mockResolvedValue({ kind: "ok", changed: false }),
    erase: jest.fn().mockResolvedValue({ kind: "deleted" }),
  };
  await render(
    <CloudScreen cloud={cloud} lock={jest.fn()} update={jest.fn()} />,
  );
  return cloud;
};
test("explicit sync requires matching passphrases and does not silently enable from a sign-in", async () => {
  const cloud = await setup();
  expect(cloud.run).not.toHaveBeenCalled();
  await type("Sync passphrase", "synthetic secret");
  await type("Repeat sync passphrase", "typo");
  await press("Enable encrypted sync");
  expect(cloud.run).not.toHaveBeenCalled();
  await type("Repeat sync passphrase", "synthetic secret");
  await press("Enable encrypted sync");
  expect(cloud.run).toHaveBeenCalledWith(
    expect.anything(),
    "synthetic secret",
    undefined,
  );
});
test("cloud deletion is distinct from pause and requires explicit confirmation", async () => {
  const cloud = await setup(true);
  await press("Delete cloud copy");
  await press("Confirm cloud deletion");
  expect(cloud.erase).not.toHaveBeenCalled();
  await type("Type DELETE", "DELETE");
  await press("Confirm cloud deletion");
  expect(cloud.erase).toHaveBeenCalledTimes(1);
});
test("review shows the conflicting entries before a scoped choice", async () => {
  const cloud = await setup(true);
  cloud.run.mockResolvedValueOnce({
    kind: "conflict",
    conflicts: ["Rice vs toast"],
    revision: 5,
    generation: "a",
  });
  await press("Sync now");
  expect(screen.getByText("Rice vs toast")).toBeTruthy();
  await press("Use cloud for conflicts");
  expect(cloud.run).toHaveBeenLastCalledWith(expect.anything(), undefined, {
    choice: "cloud",
    revision: 5,
    generation: "a",
  });
});
test("automatic sync starts on home, retries and cancels when leaving the diary", async () => {
  jest.useFakeTimers();
  const cloud = {
    enabled: () => true,
    run: jest.fn().mockResolvedValue({ kind: "offline" }),
    pause: jest.fn(),
    erase: jest.fn(),
  } satisfies Cloud;
  const refresh = jest.fn();
  function Home() {
    useAutomatic(cloud, true, refresh);
    return null;
  }
  try {
    const view = await render(<Home />);
    await act(async () => {
      jest.advanceTimersByTime(2000);
    });
    expect(cloud.run).toHaveBeenCalledTimes(1);
    await act(async () => {
      jest.advanceTimersByTime(60000);
    });
    expect(cloud.run).toHaveBeenCalledTimes(2);
    await view.unmount();
    await act(async () => {
      jest.advanceTimersByTime(60000);
    });
    expect(cloud.run).toHaveBeenCalledTimes(2);
  } finally {
    jest.useRealTimers();
  }
});

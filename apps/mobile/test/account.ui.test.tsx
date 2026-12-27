import { render, screen, fireEvent } from "@testing-library/react-native";
import { AppState } from "react-native";
import { Account } from "../src/features/account";
const press = (name: string) =>
  fireEvent.press(screen.getByRole("button", { name }));
test("account sign-in defaults to local photos and clears failed credentials", async () => {
  const enter = jest.fn().mockRejectedValue(Error("private reason"));
  await render(
    <Account account={{ enter, leave: jest.fn() }} lock={jest.fn()} />,
  );
  await fireEvent.changeText(
    screen.getByLabelText("Email"),
    "a@example.invalid",
  );
  await fireEvent.changeText(screen.getByLabelText("Password"), "synthetic");
  await press("Open account diary");
  expect(enter).toHaveBeenCalledWith(
    "a@example.invalid",
    "synthetic",
    false,
    expect.anything(),
  );
  expect(screen.getByLabelText("Password").props.value).toBe("");
  expect(screen.queryByText(/private reason/)).toBeNull();
  await press("Automatic GPT analysis · Off");
  await fireEvent.changeText(screen.getByLabelText("Password"), "synthetic");
  await press("Open account diary");
  expect(enter).toHaveBeenLastCalledWith(
    "a@example.invalid",
    "synthetic",
    true,
    expect.anything(),
  );
});
test("backgrounding cancels an unfinished account switch", async () => {
  const spy = jest.spyOn(AppState, "addEventListener");
  const enter = jest.fn().mockImplementation(async () => {
    (spy.mock.calls.at(-1)![1] as (s: string) => void)("background");
  });
  await render(
    <Account account={{ enter, leave: jest.fn() }} lock={jest.fn()} />,
  );
  await fireEvent.changeText(
    screen.getByLabelText("Email"),
    "a@example.invalid",
  );
  await fireEvent.changeText(screen.getByLabelText("Password"), "synthetic");
  await press("Open account diary");
  expect(enter.mock.calls[0][3].aborted).toBe(true);
  spy.mockClear();
});
test("sign-out is local and failures are visible", async () => {
  const leave = jest.fn(() => {
    throw Error();
  });
  await render(
    <Account
      account={{ label: "a•••@example.invalid", enter: jest.fn(), leave }}
      lock={jest.fn()}
    />,
  );
  expect(screen.queryByLabelText("Password")).toBeNull();
  await press("Sign out on this device");
  expect(leave).toHaveBeenCalled();
  expect(screen.getByRole("alert")).toBeTruthy();
});

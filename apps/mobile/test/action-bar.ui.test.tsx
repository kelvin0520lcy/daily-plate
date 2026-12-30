import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { useState } from "react";
import { ActionBarHost, PinnedAction } from "../src/ui/ActionBar";

test("a double tap does not press the action that replaces the first one", async () => {
  const now = jest.spyOn(Date, "now").mockReturnValue(10_000);
  const confirm = jest.fn();
  function Steps() {
    const [weighing, setWeighing] = useState(true);
    return weighing ? (
      <PinnedAction title="Apply weight" onPress={() => setWeighing(false)} />
    ) : (
      <PinnedAction title="Confirm meal" onPress={confirm} />
    );
  }
  await render(
    <ActionBarHost>
      {(bar) => (
        <>
          <Steps />
          {bar}
        </>
      )}
    </ActionBarHost>,
  );
  const tap = (name: string) =>
    act(async () => {
      fireEvent.press(screen.getByRole("button", { name }));
    });
  await tap("Apply weight");
  await tap("Confirm meal");
  expect(confirm).not.toHaveBeenCalled();
  now.mockReturnValue(11_000);
  await tap("Confirm meal");
  expect(confirm).toHaveBeenCalledTimes(1);
  now.mockRestore();
});

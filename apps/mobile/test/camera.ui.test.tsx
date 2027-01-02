import { Portions } from "../src/features/capture/review/Portions";
import { useState } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { AppState, StyleSheet } from "react-native";
import { example } from "@diary/contracts";
import type { Food, MealKind } from "@diary/core";
import { PackagedFood, type Camera, MealCamera } from "../src/features/capture";
import { ActionBarHost } from "../src/ui/ActionBar";
import { Action } from "../src/ui/controls";
import { PageTaskContext } from "../src/ui/PageTask";
import { MarkedPhoto } from "../src/features/capture/review/MarkedPhoto";
import { GramRuler } from "../src/features/capture/review/GramRuler";
import { Correction } from "../src/features/capture/camera/Correction";
import {
  distribute,
  inconsistent,
} from "../src/features/capture/estimation/measurement";
import { dishChoices } from "../src/features/capture/camera/DishSearch";
import { studyFood } from "../src/features/catalogue/study";

const originalState = AppState.currentState;
beforeEach(() => {
  AppState.currentState = "active";
});
afterEach(() => {
  AppState.currentState = originalState;
});
const camera: Camera = ({ read, photo }) => (
  <Action
    title="Test shot"
    onPress={() => (read ? read("012345678905") : photo?.("AAAA"))}
  />
);
const press = (name: string | RegExp) =>
  fireEvent.press(screen.getByRole("button", { name }));
const type = (name: string | RegExp, value: string) =>
  fireEvent.changeText(screen.getByLabelText(name), value);
test("barcode miss can be linked to an offline photo transcription", async () => {
  const add = jest.fn();
  await render(<PackagedFood camera={camera} personal={[]} add={add} />);
  await press("Packaged food");
  await press("Scan a barcode");
  await press("Test shot");
  await press("Photo of label");
  await press("Test shot");
  await type("Food name", "Oats");
  await type("Portion (g)", "40");
  await press("Add to draft");
  expect(add).not.toHaveBeenCalled();
  await type("Energy (kcal)", "4000");
  await press("Add to draft");
  expect(add).not.toHaveBeenCalled();
  await type("Energy (kcal)", "");
  await type("Protein (g)", "8");
  await press("Add to draft");
  expect(add).toHaveBeenCalledWith([
    {
      name: "Oats",
      barcode: "012345678905",
      basis: 100,
      amount: 40,
      values: { protein: 8 },
    },
  ]);
});
const chocolate: Food = {
  barcode: "012345678905",
  name: "Dark chocolate",
  basis: 100,
  amount: 25,
  values: { energy: 540, protein: 7 },
};
test("a scanned barcode that was logged before needs no label or lookup", async () => {
  const add = jest.fn(),
    lookUp = jest.fn();
  await render(
    <PackagedFood
      start
      camera={camera}
      // The same label as a favourite is offered once.
      personal={[{ ...chocolate, barcode: "0012345678905", amount: 50 }]}
      logged={() => chocolate}
      lookUp={lookUp}
      add={add}
    />,
  );
  await press("Scan a barcode");
  await press("Test shot");
  expect(screen.getByText("Your portion, 25 g")).toBeTruthy();
  expect(screen.getByText("135 kcal, 1.8 g protein")).toBeTruthy();
  expect(
    screen.getByText("Label per 100 g: 540 kcal, 7 g protein"),
  ).toBeTruthy();
  await press("Use Dark chocolate");
  expect(add).toHaveBeenCalledWith([chocolate]);
  expect(lookUp).not.toHaveBeenCalled();
});
test("a drink from the lookup is shown in mL and stored without a unit", async () => {
  const add = jest.fn(),
    drink: Food = {
      barcode: "012345678905",
      name: "Cola",
      basis: 100,
      amount: 330,
      values: { energy: 42 },
    };
  await render(
    <PackagedFood
      start
      camera={camera}
      personal={[]}
      lookUp={async () => ({ ...drink, volume: true })}
      add={add}
    />,
  );
  await type("Barcode", "012345678905");
  await press("Look up online");
  expect(screen.getByText("Serving on the label, 330 mL")).toBeTruthy();
  expect(screen.getByText(/^Label per 100 mL: 42 kcal/)).toBeTruthy();
  expect(screen.getByText(/enter the mL you drank/)).toBeTruthy();
  await press("Use Cola");
  expect(add).toHaveBeenCalledWith([drink]);
});
test("a new barcode is looked up once scanned, but typed digits wait for a tap", async () => {
  const add = jest.fn(),
    lookUp = jest.fn(async () => chocolate);
  await render(
    <PackagedFood
      start
      camera={camera}
      personal={[]}
      lookUp={lookUp}
      add={add}
    />,
  );
  await type("Barcode", "01234567");
  await type("Barcode", "012345678905");
  expect(lookUp).not.toHaveBeenCalled();
  await press("Look up online");
  expect(lookUp).toHaveBeenCalledTimes(1);
  expect(screen.getByText(/Open Food Facts \(ODbL\)/)).toBeTruthy();
  await type("Barcode", "");
  expect(screen.queryByText("Dark chocolate")).toBeNull();
  await press("Scan a barcode");
  await press("Test shot");
  expect(lookUp).toHaveBeenCalledTimes(2);
  expect(add).not.toHaveBeenCalled();
  await press("Use Dark chocolate");
  expect(add).toHaveBeenCalledWith([chocolate]);
});
test("an unknown barcode or a failed lookup leaves the label within reach", async () => {
  const add = jest.fn(),
    lookUp = jest
      .fn()
      .mockRejectedValueOnce(Error("Offline"))
      .mockResolvedValueOnce(undefined);
  await render(
    <PackagedFood
      start
      camera={camera}
      personal={[]}
      lookUp={lookUp}
      add={add}
    />,
  );
  await press("Scan a barcode");
  // Typing stays available beside the camera, also when access is declined.
  expect(
    screen.getByRole("button", { name: "Type label values" }),
  ).toBeTruthy();
  await press("Test shot");
  expect(screen.getByText(/Couldn’t reach Open Food Facts/)).toBeTruthy();
  await press("Try again");
  expect(screen.getByText(/has no label for it/)).toBeTruthy();
  await press("Photo of label");
  await press("Type label values");
  expect(add).toHaveBeenCalledWith([
    { barcode: "012345678905", name: "", basis: 100, amount: 0, values: {} },
  ]);
});
test("an answer for an earlier barcode never lands on the next one", async () => {
  let answer: (food?: Food) => void = () => {};
  await render(
    <PackagedFood
      start
      camera={camera}
      personal={[]}
      lookUp={() => new Promise((resolve) => (answer = resolve))}
      add={jest.fn()}
    />,
  );
  await press("Scan a barcode");
  await press("Test shot");
  expect(screen.getByText("Looking up this barcode…")).toBeTruthy();
  await type("Barcode", "98765432");
  await act(async () => answer(chocolate));
  expect(screen.queryByText("Dark chocolate")).toBeNull();
  expect(screen.getByText("New barcode")).toBeTruthy();
});
test("sign-in and retake never upload, send needs a separate tap", async () => {
  const before = AppState.currentState;
  AppState.currentState = "active";
  try {
    const add = jest.fn(),
      scan = jest.fn(async () => example("label")),
      login = jest.fn(async () => scan);
    await render(
      <PackagedFood camera={camera} login={login} personal={[]} add={add} />,
    );
    await press("Packaged food");
    await press("Photo of label");
    await press("Test shot");
    await press("Retake");
    await press("Test shot");
    await type("Email", "test@example.invalid");
    await type("Password", "synthetic");
    await press("Sign in");
    expect(scan).not.toHaveBeenCalled();
    await press("Send crop for analysis");
    expect(scan).toHaveBeenCalledTimes(1);
    expect(add).not.toHaveBeenCalled();
    await press("Use suggestions");
    expect(add).toHaveBeenCalledTimes(1);
  } finally {
    AppState.currentState = before;
  }
});
test("real photo entry runs inference, fixes portions and confirms with a price", async () => {
  const apply = jest.fn(),
    classify = jest.fn(async () => [
      { name: "Hainanese chicken rice", score: 0.87 },
    ]);
  await render(
    <MealCamera
      leave={jest.fn()}
      camera={camera}
      vision={{ classify }}
      orders={[]}
      apply={apply}
      manual={jest.fn()}
    />,
  );
  await press("Test shot");
  await screen.findByText("Hainanese chicken rice");
  expect(classify).toHaveBeenCalledWith("AAAA");
  expect(screen.getByText("About 412 g in total")).toBeTruthy();
  expect(screen.queryByLabelText("Meal price")).toBeNull();
  await press("Price");
  await press("Inspect White rice");
  await press("Half White rice");
  await press("Inspect White rice");
  expect(screen.getByLabelText("White rice grams").props.value).toBe("130.2");
  await type("Meal price", "5.50");
  await press("Price");
  expect(screen.queryByLabelText("Meal price")).toBeNull();
  expect(screen.getByText("S$5.50")).toBeTruthy();
  await press("Price");
  expect(screen.getByLabelText("Meal price").props.value).toBe("5.50");
  expect(apply).not.toHaveBeenCalled();
  await press("Add to today");
  expect(apply.mock.calls[0]![0][0].amount).toBe(130.21);
  expect(apply.mock.calls[0]![0][1].amount).toBe(102.02);
  expect(apply.mock.calls[0]![1]).toBe("5.50");
});
test("a remembered session analyses each shot once and scales the estimated plate without typing", async () => {
  const scan = jest.fn(async () => example("plate")),
    apply = jest.fn(),
    classify = jest.fn();
  const login = Object.assign(async () => scan, { resume: () => scan });
  await render(
    <MealCamera
      leave={jest.fn()}
      camera={camera}
      login={login}
      vision={{ classify }}
      orders={[]}
      manual={jest.fn()}
      apply={apply}
    />,
  );
  await press("Test shot");
  await screen.findByText("Estimated by GPT");
  expect(scan).toHaveBeenCalledTimes(1);
  expect(classify).not.toHaveBeenCalled();
  expect(apply).not.toHaveBeenCalled();
  await press("Half plate");
  await press("Add to today");
  expect(
    apply.mock.calls[0][0].map((f: { amount: number }) => f.amount),
  ).toEqual([90, 50]);
});
test.each(["Scan: Scan limit reached. Use offline portions.", "offline"])(
  "a failed scan offers an offline estimate when %s",
  async (reason) => {
    const scan = jest.fn(async () => {
        throw Error(reason);
      }),
      apply = jest.fn(),
      classify = jest.fn(async () => [{ name: "Nasi lemak", score: 0.8 }]);
    const login = Object.assign(async () => scan, { resume: () => scan });
    await render(
      <MealCamera
        leave={jest.fn()}
        camera={camera}
        login={login}
        vision={{ classify }}
        orders={[]}
        manual={jest.fn()}
        apply={apply}
      />,
    );
    await press("Test shot");
    // Nothing is guessed on its own. The person picks what happens next.
    await screen.findByText("The check didn’t finish");
    expect(classify).not.toHaveBeenCalled();
    await press("Estimate offline");
    await screen.findByText("Nasi lemak");
    expect(scan).toHaveBeenCalledTimes(1);
    expect(classify).toHaveBeenCalledTimes(1);
    expect(apply).not.toHaveBeenCalled();
  },
);
test("first sign in analyses the selected meal and retake reuses the session", async () => {
  const scan = jest.fn(async () => example("plate")),
    login = jest.fn(async () => scan);
  await render(
    <MealCamera
      leave={jest.fn()}
      camera={camera}
      login={login}
      orders={[]}
      manual={jest.fn()}
      apply={jest.fn()}
    />,
  );
  await press("Test shot");
  await press("Sign in for GPT analysis");
  expect(screen.getByText(/Turn off GPT analysis in Settings/)).toBeTruthy();
  await type("Email", "test@example.invalid");
  await type("Password", "synthetic");
  await press("Sign in");
  await screen.findByText("Estimated by GPT");
  await press("Retake");
  expect(screen.getByText(/Encrypted sync is separate/)).toBeTruthy();
  await press("Test shot");
  await screen.findByText("Estimated by GPT");
  expect(scan).toHaveBeenCalledTimes(2);
  expect(login).toHaveBeenCalledTimes(1);
});
test("a photo taken just before leaving the app is still scanned", async () => {
  const before = AppState.currentState;
  AppState.currentState = "background";
  try {
    const scan = jest.fn(async () => example("plate")),
      login = Object.assign(async () => scan, { resume: () => scan });
    await render(
      <MealCamera
        leave={jest.fn()}
        camera={camera}
        login={login}
        orders={[]}
        manual={jest.fn()}
        apply={jest.fn()}
      />,
    );
    await press("Test shot");
    await screen.findByText("Estimated by GPT");
    expect(scan).toHaveBeenCalledTimes(1);
  } finally {
    AppState.currentState = before;
  }
});
test("an unreadable photo can be sent again or estimated offline, with its source visible", async () => {
  const scan = jest.fn(async () => {
    throw Error("Scan: GPT couldn’t identify food in this crop.");
  });
  const login = Object.assign(async () => scan, { resume: () => scan });
  await render(
    <MealCamera
      leave={jest.fn()}
      camera={camera}
      login={login}
      vision={{ classify: async () => [{ name: "Nasi lemak", score: 0.9 }] }}
      orders={[]}
      manual={jest.fn()}
      apply={jest.fn()}
    />,
  );
  await press("Test shot");
  await screen.findByText(/couldn’t identify food/);
  await press("Try again");
  expect(scan).toHaveBeenCalledTimes(2);
  await screen.findByText(/couldn’t identify food/);
  await press("Estimate offline");
  await screen.findByText("Offline estimate");
  expect(screen.getByText("Nasi lemak")).toBeTruthy();
  expect(scan).toHaveBeenCalledTimes(2);
});
test("mini snack keeps its specific name, serving and per-item macros when adjusted", async () => {
  const base = example("plate");
  if (base.mode !== "plate") throw Error();
  const scan = jest.fn(async () => ({
    ...base,
    dish: "Snickers Mini",
    portion: "One wrapped mini bar",
    items: [
      {
        ...base.items[0]!,
        name: "Snickers Mini",
        preparation: "chocolate bar",
        alternative: null,
        grams: 10,
        kcalPer100: 490,
        proteinPer100: 7,
        carbsPer100: 60,
        fatPer100: 25,
      },
    ],
  }));
  const login = Object.assign(async () => scan, { resume: () => scan }),
    apply = jest.fn();
  await render(
    <MealCamera
      leave={jest.fn()}
      camera={camera}
      login={login}
      orders={[]}
      manual={jest.fn()}
      apply={apply}
    />,
  );
  await press("Test shot");
  await screen.findByText("One wrapped mini bar");
  expect(screen.getAllByText("Snickers Mini").length).toBeGreaterThan(0);
  expect(screen.getByText("2.5 g")).toBeTruthy();
  await press("Inspect Snickers Mini");
  await type("Snickers Mini grams", "20");
  expect(screen.getByText("5 g")).toBeTruthy();
  await press("Add to today");
  expect(apply.mock.calls[0][0][0].name).toBe("Snickers Mini");
  expect(apply.mock.calls[0][0][0].amount).toBe(20);
});
test("weak offline noodle guess is offered without preselecting a meal", async () => {
  const classify = async () => [
    { name: "Khao soi", score: 75 / 256 },
    { name: "Char kway teow", score: 31 / 256 },
  ];
  await render(
    <MealCamera
      leave={jest.fn()}
      camera={camera}
      vision={{ classify }}
      orders={[]}
      manual={jest.fn()}
      apply={jest.fn()}
    />,
  );
  await press("Test shot");
  await screen.findByText(/Not sure which dish/);
  expect(screen.queryByText("Add to today")).toBeNull();
  await press("Char kway teow");
  expect(screen.getByText("Add to today")).toBeTruthy();
});
test("correcting an unsure dish refocuses the result and removes discarded guesses", async () => {
  const reveal = jest.fn();
  const classify = async () => [
    { name: "Ramen", score: 0.25 },
    { name: "Misua", score: 0.1 },
  ];
  await render(
    <MealCamera
      leave={jest.fn()}
      camera={camera}
      vision={{ classify }}
      orders={[]}
      manual={jest.fn()}
      apply={jest.fn()}
      reveal={reveal}
    />,
  );
  await press("Test shot");
  await screen.findByText(/Not sure which dish/);
  reveal.mockClear();
  await type("Search for the dish", "laksa");
  await press("laksa");
  expect(reveal).toHaveBeenCalled();
  expect(screen.queryByText("Ramen")).toBeNull();
  expect(screen.getByText("Add to today")).toBeTruthy();
});

test("the weight and price beside Confirm open their own fields", async () => {
  const classify = async () => [{ name: "Empanada", score: 0.2 }];
  const host = (bar: React.ReactNode) => (
    <>
      <MealCamera
        leave={jest.fn()}
        camera={camera}
        vision={{ classify }}
        orders={[]}
        manual={jest.fn()}
        apply={jest.fn()}
      />
      {bar}
    </>
  );
  await render(<ActionBarHost>{host}</ActionBarHost>);
  await press("Test shot");
  await screen.findByText(/Not sure which dish/);
  await type("Search for the dish", "pisang goreng");
  await press("pisang goreng");
  expect(screen.getByLabelText(/^Typical weight, About \d+ g$/)).toBeTruthy();
  await press(/^Estimated price, About S\$/);
  await type("Meal price", "2.40");
  expect(screen.getByLabelText("Price, S$2.40")).toBeTruthy();
  await press(/^Typical weight/);
  await type(/grams$/, "60");
  expect(screen.getByLabelText("Weight, 60 g")).toBeTruthy();
});

test("net food weight anchors serving controls and never saves on its own", async () => {
  const apply = jest.fn();
  await render(
    <MealCamera
      leave={jest.fn()}
      camera={camera}
      vision={{
        classify: async () => [{ name: "Hainanese chicken rice", score: 0.87 }],
      }}
      orders={[]}
      apply={apply}
      manual={jest.fn()}
    />,
  );
  await press("Test shot");
  await screen.findByText("Hainanese chicken rice");
  await press("Weigh or edit the meal");
  await press("Weigh meal");
  await type("Net weight (g)", "-2");
  expect(screen.getByRole("button", { name: "Apply weight" })).toBeDisabled();
  expect(screen.queryByRole("button", { name: "Add to today" })).toBeNull();
  await type("Net weight (g)", "516");
  await press("Inspect White rice");
  await press("Apply weight");
  expect(screen.getByRole("button", { name: "Add to today" })).toBeEnabled();
  expect(screen.getByLabelText("White rice grams").props.value).toBe("326.2");
  await press("Half plate");
  expect(screen.getByLabelText("White rice grams").props.value).toBe("163.1");
  await press("Undo changes");
  await press("Inspect White rice");
  expect(screen.getByLabelText("White rice grams").props.value).toBe("260.4");
  expect(apply).not.toHaveBeenCalled();
});
test("inconsistent label shows the suspect numbers and lets me correct the product name", async () => {
  const base = example("label");
  if (base.mode !== "label") throw Error();
  const accept = jest.fn();
  await render(
    <Correction
      result={{
        ...base,
        name: "Product of Malaysia",
        basis: 250,
        energyKcal: 560,
        proteinG: 15,
        fatG: 16,
        carbsG: 30,
      }}
      personal={[]}
      accept={accept}
    />,
  );
  expect(screen.getByText(/Check the label/)).toBeTruthy();
  expect(screen.getByText(/30 g carbohydrate/)).toBeTruthy();
  await type("Product name", "Rice tray");
  await press("Use suggestions");
  expect(accept.mock.calls[0][0][0].name).toBe("Rice tray");
});
test("shares conserve weight, invalid weights cannot zero an ingredient", () => {
  expect(distribute([1, 1, 1], "10,01")).toEqual([3.34, 3.33, 3.34]);
  expect(distribute([1, 100], "0.01")).toBeUndefined();
  expect(inconsistent({ energy: 400, protein: 4 })).toBe(false);
  expect(inconsistent({ energy: 400, protein: 10, carbs: 45, fat: 20 })).toBe(
    false,
  );
});
test("study estimates require a matching dish and explicit selection, scaling sodium once", async () => {
  expect(studyFood("laksa potato chips")).toBeUndefined();
  expect(studyFood("laksa")?.values.sodium).toBe(1380);
  const apply = jest.fn();
  await render(
    <MealCamera
      leave={jest.fn()}
      camera={camera}
      vision={{
        classify: async () => [{ name: "Hainanese chicken rice", score: 0.87 }],
      }}
      orders={[]}
      apply={apply}
      manual={jest.fn()}
    />,
  );
  await press("Test shot");
  await screen.findByText("Hainanese chicken rice");
  await press("Weigh or edit the meal");
  await press("Weigh meal");
  await type("Net weight (g)", "206");
  await press("Use study estimate");
  expect(screen.getAllByText("388").length).toBeGreaterThan(0);
  expect(screen.getAllByText("19.2 g").length).toBeGreaterThan(0);
  expect(screen.getByText("319 mg")).toBeTruthy();
  expect(apply).not.toHaveBeenCalled();
  await press("Add to today");
  expect(apply.mock.calls[0][0]).toEqual([
    expect.objectContaining({
      basis: 412,
      amount: 206,
      name: "Steamed chicken rice (SG study)",
    }),
  ]);
});
test("only the thumbnail reaches a confirmed meal", async () => {
  const apply = jest.fn();
  await render(
    <MealCamera
      leave={jest.fn()}
      camera={camera}
      vision={{
        thumbnail: async () => "/9j/AAAA",
        classify: async () => [{ name: "Hainanese chicken rice", score: 0.87 }],
      }}
      orders={[]}
      apply={apply}
      manual={jest.fn()}
    />,
  );
  await press("Test shot");
  await screen.findByText("Hainanese chicken rice");
  expect(apply).not.toHaveBeenCalled();
  await press("Add to today");
  expect(apply.mock.calls[0][4]).toBe("/9j/AAAA");
});
test("manual fallback after a missed recognition keeps the photo unless declined", async () => {
  const manual = jest.fn();
  await render(
    <MealCamera
      leave={jest.fn()}
      camera={camera}
      vision={{ thumbnail: async () => "/9j/AAAA", classify: async () => [] }}
      orders={[]}
      apply={jest.fn()}
      manual={manual}
    />,
  );
  await press("Test shot");
  await screen.findByRole("switch", { name: "Keep photo with meal" });
  await press("Enter manually");
  expect(manual).toHaveBeenCalledWith("/9j/AAAA");
  await act(async () => {
    fireEvent.press(
      screen.getByRole("switch", { name: "Keep photo with meal" }),
    );
  });
  await press("Enter manually");
  expect(manual).toHaveBeenLastCalledWith(undefined);
});
test("regional photo correction is reversible without another scan", async () => {
  const base = example("plate");
  if (base.mode !== "plate") throw Error();
  const scan = jest.fn(async () => ({
    ...base,
    dish: "Hainanese chicken rice",
    portion: "one typical plate",
    items: base.items.map((f, i) => ({ ...f, grams: i === 0 ? 300 : 200 })),
  }));
  const login = Object.assign(async () => scan, { resume: () => scan }),
    apply = jest.fn();
  await render(
    <MealCamera
      leave={jest.fn()}
      camera={camera}
      login={login}
      orders={[]}
      manual={jest.fn()}
      apply={apply}
    />,
  );
  await press("Test shot");
  await screen.findByText("About 478 g in total");
  await press("Use original photo estimate");
  expect(screen.getByText("About 500 g in total")).toBeTruthy();
  expect(scan).toHaveBeenCalledTimes(1);
  expect(apply).not.toHaveBeenCalled();
});
test("portion editing rejects scientific notation and accepts comma decimals", async () => {
  const apply = jest.fn();
  await render(
    <MealCamera
      leave={jest.fn()}
      camera={camera}
      vision={{
        classify: async () => [{ name: "Hainanese chicken rice", score: 0.9 }],
      }}
      orders={[]}
      apply={apply}
      manual={jest.fn()}
    />,
  );
  await press("Test shot");
  await press("Weigh or edit the meal");
  await press("Inspect White rice");
  await type("White rice grams", "1e3");
  expect(screen.getByRole("button", { name: "Add to today" })).toBeDisabled();
  await type("White rice grams", "123,5");
  await press("Add to today");
  expect(apply.mock.calls[0][0][0].amount).toBe(123.5);
});
test("label correction accepts decimal comma with half serving", async () => {
  const accept = jest.fn();
  await render(
    <Correction result={example("label")} personal={[]} accept={accept} />,
  );
  await type("Portion 1 grams", "80,5");
  await press("Half portion 1");
  await press("Use suggestions");
  expect(accept.mock.calls[0][0][0].amount).toBe(40.25);
});

test("mini snack retains its size, flags oversized estimates and lets me use a reported net weight", async () => {
  const result = example("plate");
  if (result.mode !== "plate") throw Error();
  const scan = jest.fn(async () => ({
    ...result,
    dish: "Mini cocoa bar",
    portion: "One wrapped bar, net wt 12 g",
    items: [
      {
        ...result.items[0]!,
        name: "Cocoa bar",
        preparation: "wrapped",
        grams: 55,
        kcalPer100: 500,
        proteinPer100: 5,
      },
    ],
  }));
  const login = Object.assign(async () => scan, { resume: () => scan });
  const apply = jest.fn();
  await render(
    <MealCamera
      leave={jest.fn()}
      camera={camera}
      login={login}
      orders={[]}
      manual={jest.fn()}
      apply={apply}
    />,
  );
  await press("Test shot");
  await screen.findByText(/Check the mini/);
  await press("Use pack weight (12 g)");
  await press("½ serving");
  expect(screen.getByText("About 6 g in total")).toBeTruthy();
  await press("One serving");
  expect(screen.queryByText(/Check the mini/)).toBeNull();
  expect(screen.getAllByText("60").length).toBeGreaterThan(0);
  expect(screen.getAllByText("0.6 g").length).toBeGreaterThan(0);
  expect(apply).not.toHaveBeenCalled();
  await press("Add to today");
  expect(apply.mock.calls[0][0][0]).toMatchObject({
    amount: 12,
    name: "Mini cocoa bar",
  });
  expect(scan).toHaveBeenCalledTimes(1);
});

test("mixed dishes identify the uncertain ingredient and let me remove a duplicate before saving", async () => {
  const result = example("plate");
  if (result.mode !== "plate") throw Error();
  const scan = jest.fn(async () => ({
    ...result,
    dish: "Bibimbap",
    items: [
      {
        ...result.items[0]!,
        name: "Bibimbap",
        grams: 380,
        kcalPer100: 155,
        proteinPer100: 6,
      },
      {
        ...result.items[1]!,
        name: "Egg",
        preparation: "fried",
        grams: 55,
        kcalPer100: 170,
        proteinPer100: 12,
      },
    ],
  }));
  const login = Object.assign(async () => scan, { resume: () => scan });
  const apply = jest.fn();
  await render(
    <MealCamera
      leave={jest.fn()}
      camera={camera}
      login={login}
      orders={[]}
      manual={jest.fn()}
      apply={apply}
    />,
  );
  await press("Test shot");
  await screen.findByText(/Check the whole dish/);
  expect(screen.getByText("Did you have the egg?")).toBeTruthy();
  await press("Leave out the egg");
  expect(screen.queryByText(/Check the whole dish/)).toBeNull();
  expect(screen.getByText(/Left out/)).toBeTruthy();
  await press("Keep the egg");
  expect(screen.getByText(/Check the whole dish/)).toBeTruthy();
  await press("Leave out the egg");
  expect(apply).not.toHaveBeenCalled();
  await press("Add to today");
  expect(apply.mock.calls[0][0]).toHaveLength(1);
});

test("household rice correction keeps the chicken and anchors subsequent fractions", async () => {
  const apply = jest.fn();
  await render(
    <MealCamera
      leave={jest.fn()}
      camera={camera}
      vision={{
        classify: async () => [{ name: "Hainanese chicken rice", score: 0.9 }],
      }}
      orders={[]}
      apply={apply}
      manual={jest.fn()}
    />,
  );
  await press("Test shot");
  await screen.findByText("Hainanese chicken rice");
  await press("Weigh or edit the meal");
  await press("Inspect White rice");
  await press("Portion guide for White rice");
  await press("½ cup");
  expect(screen.getByLabelText("White rice grams").props.value).toBe("79");
  await press("Inspect Chicken breast");
  expect(screen.getByLabelText("Chicken breast grams").props.value).toBe("102");
  await press("Inspect White rice");
  await press("Half plate");
  expect(screen.getByLabelText("White rice grams").props.value).toBe("39.5");
  await press("Undo changes");
  await press("Inspect White rice");
  expect(screen.getByLabelText("White rice grams").props.value).toBe("260.4");
  expect(apply).not.toHaveBeenCalled();
});

test("piece counts scale the printed column without changing the source label", async () => {
  const accept = jest.fn();
  const base = example("label");
  if (base.mode !== "label") throw Error();
  await render(
    <Correction
      result={{
        ...base,
        basis: 27,
        energyKcal: 130,
        proteinG: 2,
        carbsG: 17,
        sugarG: 14,
        fatG: 6,
        saturatedFatG: 2.5,
        sodiumMg: 65,
        fibreG: null,
      }}
      personal={[]}
      accept={accept}
    />,
  );
  await press("Count pieces");
  await type("Pieces per 27 g", "0");
  expect(screen.getByRole("button", { name: "Apply pieces" })).toBeDisabled();
  await type("Pieces per 27 g", "3");
  await type("Pieces eaten", "1");
  expect(
    screen.getByRole("button", { name: "Use suggestions" }),
  ).toBeDisabled();
  await press("Apply pieces");
  expect(screen.getByText(/9 g eaten: 43.3 kcal, 0.7 g protein/)).toBeTruthy();
  expect(accept).not.toHaveBeenCalled();
  await press("Use suggestions");
  expect(accept.mock.calls[0][0][0]).toMatchObject({
    amount: 9,
    basis: 27,
    values: { energy: 130, protein: 2 },
  });
});

test("saved ingredient weights are opt-in, scale once, and undo returns to the photo", async () => {
  const foods = [
    { name: "Rice", amount: 150, basis: 100, values: { energy: 130 } },
    { name: "Chicken", amount: 100, basis: 100, values: { energy: 200 } },
  ];
  const apply = jest.fn();
  await render(
    <Portions
      photo="AAAA"
      foods={foods}
      dish="Chicken rice"
      details={[]}
      cloud
      cost=""
      price={jest.fn()}
      apply={apply}
      orders={[
        {
          title: "Chicken rice",
          id: "order",
          version: 1,
          foods: [{ ...foods[0]!, amount: 180 }, foods[1]!],
        },
      ]}
    />,
  );
  expect(screen.getByText("About 250 g in total")).toBeTruthy();
  await press("Use saved portions (280 g)");
  await press("¾ plate");
  await press("¾ plate");
  expect(screen.getByText("About 210 g in total")).toBeTruthy();
  expect(
    screen.getByRole("button", { name: "¾ plate" }).props.accessibilityState
      .selected,
  ).toBe(true);
  await press("Weigh or edit the meal");
  await press("Undo changes");
  expect(screen.getByText("About 250 g in total")).toBeTruthy();
  expect(apply).not.toHaveBeenCalled();
});

test("compare a local dish at the current fraction without typing a weight", async () => {
  const apply = jest.fn();
  await render(
    <MealCamera
      leave={jest.fn()}
      camera={camera}
      vision={{
        classify: async () => [{ name: "Hainanese chicken rice", score: 0.87 }],
      }}
      orders={[]}
      apply={apply}
      manual={jest.fn()}
    />,
  );
  await press("Test shot");
  await screen.findByText("Hainanese chicken rice");
  await press("Half plate");
  await press("Weigh or edit the meal");
  await press("Compare with a Singapore serving");
  expect(screen.getByText("Compare at the same weight")).toBeTruthy();
  expect(
    screen.getByText(/206 g has 388 kcal, 19.2 g protein and 319 mg sodium/),
  ).toBeTruthy();
  await press("Use study estimate");
  expect(screen.getByText("319 mg")).toBeTruthy();
  await press("One serving");
  expect(screen.getByText("638 mg")).toBeTruthy();
  await press("Undo changes");
  expect(screen.getByText("About 412 g in total")).toBeTruthy();
  expect(apply).not.toHaveBeenCalled();
});

test("seasoning adjustments update the selected row only and never log automatically", async () => {
  const apply = jest.fn();
  await render(
    <MealCamera
      leave={jest.fn()}
      camera={camera}
      vision={{
        classify: async () => [{ name: "Hainanese chicken rice", score: 0.87 }],
      }}
      orders={[]}
      apply={apply}
      manual={jest.fn()}
    />,
  );
  await press("Test shot");
  await screen.findByText("Hainanese chicken rice");
  expect(screen.queryByLabelText("Cooking oil grams")).toBeNull();
  await press("Weigh or edit the meal");
  await press("Inspect Cooking oil");
  await press("1 tsp");
  expect(screen.getByLabelText("Cooking oil grams").props.value).toBe("4.5");
  await press("Inspect Soy sauce");
  expect(screen.queryByLabelText("Cooking oil grams")).toBeNull();
  await press("½ tsp");
  expect(screen.getByLabelText("Soy sauce grams").props.value).toBe("3");
  expect(screen.getByText(/168 mg sodium/)).toBeTruthy();
  expect(apply).not.toHaveBeenCalled();
  await press("Add to today");
  expect(
    apply.mock.calls[0][0].map((f: { amount: number }) => f.amount),
  ).toEqual([260.42, 102.02, 11.66, 4.5, 3]);
});

test("dish context is optional, ingredients and sodium update with the draft", async () => {
  const scan = jest.fn(async () => ({
    mode: "plate" as const,
    version: 1 as const,
    dish: "Lunch",
    items: ["Chicken ham sandwich", "Cheese"].map((name, i) => ({
      name,
      grams: 100,
      preparation: "toasted",
      kcalPer100: 200,
      proteinPer100: 12,
      sodiumMgPer100: i ? 437 : 1200,
      confidence: "high" as const,
      alternative: null,
      point: i ? null : { x: 42, y: 48 },
    })),
  }));
  const apply = jest.fn();
  await render(
    <MealCamera
      leave={jest.fn()}
      camera={camera}
      login={Object.assign(async () => scan, { resume: () => scan })}
      orders={[]}
      manual={jest.fn()}
      apply={apply}
    />,
  );
  await type("Dish name (optional)", " Ham sandwich ");
  await press("Test shot");
  await screen.findByText(/82% of the adult/);
  expect(scan).toHaveBeenCalledWith(
    "plate",
    "AAAA",
    expect.anything(),
    "Ham sandwich",
  );
  expect(screen.getByLabelText("Inspect Chicken ham sandwich")).toBeTruthy();
  expect(screen.queryByLabelText(/position of/)).toBeNull();
  expect(screen.getByText(/already included/)).toBeTruthy();
  expect(screen.queryByText("Next ingredient")).toBeNull();
  await press("Inspect Cheese");
  expect(screen.getByText("437 mg sodium")).toBeTruthy();
  expect(
    screen.queryByText(/200 kcal, 12 g protein, 437 mg sodium/),
  ).toBeNull();
  expect(
    screen.getByLabelText("Inspect Cheese").props.accessibilityHint,
  ).toContain("100 grams");
  await press("Half Cheese");
  expect(
    screen.getByLabelText("Inspect Cheese").props.accessibilityHint,
  ).toContain("50 grams");
  expect(screen.getByText("219 mg sodium")).toBeTruthy();
  await press("Retake");
  expect(screen.getByLabelText("Dish name (optional)").props.value).toBe("");
  expect(apply).not.toHaveBeenCalled();
});

test("recent corrected portions are optional and plate fractions change the breakdown", async () => {
  const food = {
    name: "Laksa",
    basis: 100,
    values: { energy: 120 },
    amount: 500,
  };
  const apply = jest.fn();
  await render(
    <Portions
      photo="AAAA"
      dish="Laksa"
      foods={[food]}
      history={[450, 430].map((amount) => ({
        caption: "Laksa",
        items: [{ ...food, amount }],
      }))}
      details={[]}
      apply={apply}
      cost=""
      price={jest.fn()}
      cloud
    />,
  );
  await press("Use usual portions (440 g)");
  await press("Inspect Laksa");
  expect(
    screen.getByLabelText("Inspect Laksa").props.accessibilityHint,
  ).toContain("440 grams");
  await press("½ serving");
  expect(
    screen.getByLabelText("Inspect Laksa").props.accessibilityHint,
  ).toContain("220 grams");
  await press("Undo changes");
  expect(
    screen.getByLabelText("Inspect Laksa").props.accessibilityHint,
  ).toContain("500 grams");
  expect(apply).not.toHaveBeenCalled();
});

test("offline exact name uses a reference without claiming visual recognition", async () => {
  const classify = jest.fn();
  await render(
    <MealCamera
      leave={jest.fn()}
      camera={camera}
      login={jest.fn()}
      vision={{ classify }}
      orders={[]}
      manual={jest.fn()}
      apply={jest.fn()}
    />,
  );
  await type("Dish name (optional)", "Laksa");
  await press("Test shot");
  await screen.findByText(/A typical serving is 577 g/);
  expect(classify).not.toHaveBeenCalled();
  expect(screen.queryByText(/photo identifies/)).toBeNull();
  await press("Sign in for GPT analysis");
  expect(screen.getByText(/optional dish name/)).toBeTruthy();
});

test("seven foods stay readable when their dots overlap, and a dot can be moved", async () => {
  const names = [
    "Fried chicken",
    "White rice",
    "Cucumber",
    "Boiled egg",
    "Peanuts",
    "Chili sambal",
    "Anchovies",
  ];
  const grams = [180, 220, 35, 50, 15, 35, 8];
  const kcal = [450, 286, 5.3, 77.5, 87.8, 38.5, 16.8];
  const protein = [37.6, 5.9, 0.2, 6.5, 3.9, 0.5, 3.4];
  const scan = jest.fn(async () => ({
    mode: "plate" as const,
    version: 1 as const,
    dish: "Fried chicken rice plate",
    items: names.map((name, i) => ({
      name,
      grams: grams[i]!,
      preparation: "as served",
      kcalPer100: (kcal[i]! * 100) / grams[i]!,
      proteinPer100: (protein[i]! * 100) / grams[i]!,
      confidence: "medium" as const,
      alternative: null,
      point: i === 6 ? null : { x: 18, y: 69 },
    })),
  }));
  const apply = jest.fn();
  await render(
    <MealCamera
      leave={jest.fn()}
      camera={camera}
      login={Object.assign(async () => scan, { resume: () => scan })}
      vision={{ thumbnail: async () => "sample" }}
      orders={[]}
      manual={jest.fn()}
      apply={apply}
    />,
  );
  await press("Test shot");
  await screen.findByRole("switch", { name: "Keep photo with meal" });
  for (const [i, name] of names.entries())
    expect(
      screen.getByLabelText("Inspect " + name).props.accessibilityHint,
    ).toContain(protein[i] + " grams protein");
  await fireEvent(screen.getByTestId("marked-photo"), "layout", {
    nativeEvent: { layout: { width: 320 } },
  });
  expect(screen.queryByLabelText("7, Anchovies")).toBeNull();
  await press("Inspect Boiled egg");
  const egg = screen.getByRole("button", {
    name: "4, Boiled egg",
    selected: true,
  });
  const at = (pageX: number, pageY: number) => ({
    nativeEvent: { pageX, pageY },
  });
  await fireEvent(egg, "responderGrant", at(100, 100));
  await fireEvent(egg, "responderMove", at(180, 60));
  await fireEvent(egg, "responderRelease", at(180, 60));
  expect(screen.getAllByTestId("plate-protein")).toHaveLength(7);

  await press("1, Fried chicken");
  await press("Add to today");
  const saved = apply.mock.calls[0][5];
  expect(saved[3].point.x).toBeGreaterThan(30);
  expect(saved[3].point.y).toBeLessThan(65);
  // Dots that were only spread apart keep the position from the scan.
  expect(saved[0]).toEqual({ point: { x: 18, y: 69 }, uncertain: false });
  expect(saved[6]).toEqual({ point: null, uncertain: false });
  expect(scan).toHaveBeenCalledTimes(1);
});

test("missing grams never assign a different food to an open row", async () => {
  const apply = jest.fn();
  const foods = ["Egg", "Rice"].map((name) => ({
    name,
    amount: 100,
    basis: 100,
    values: { energy: 120 },
  }));
  await render(
    <Portions
      photo="AAAA"
      dish="Egg rice"
      foods={foods}
      details={[]}
      apply={apply}
      cost=""
      price={jest.fn()}
      cloud
    />,
  );
  await press("Inspect Rice");
  await type("Rice grams", "");
  expect(
    screen.getByLabelText("Inspect Rice").props.accessibilityState.expanded,
  ).toBe(true);
  expect(
    screen.getByLabelText("Add to today").props.accessibilityState.disabled,
  ).toBe(true);
  await type("Rice grams", "100");
  await press("Inspect Egg");
  await press("Remove Egg");
  expect(screen.queryByLabelText("Inspect Egg")).toBeNull();
  expect(
    screen.getByLabelText("Inspect Rice").props.accessibilityHint,
  ).toContain("100 grams");
  expect(apply).not.toHaveBeenCalled();
  await press("Add to today");
  expect(apply.mock.calls[0][0]).toEqual([foods[1]]);
  expect(apply.mock.calls[0][5]).toEqual([{ point: null, uncertain: false }]);
});

test("catalogue lookup keeps the detected ingredient without showing the guessed location", async () => {
  const scan = jest.fn(async () => ({
    mode: "plate" as const,
    version: 1 as const,
    dish: "Rice",
    items: [
      {
        name: "white rice",
        preparation: "steamed",
        grams: 150,
        kcalPer100: 130,
        proteinPer100: 2,
        sodiumMgPer100: 4,
        confidence: "high" as const,
        alternative: null,
        point: { x: 44, y: 60 },
      },
    ],
  }));
  await render(
    <MealCamera
      leave={jest.fn()}
      camera={camera}
      login={Object.assign(async () => scan, { resume: () => scan })}
      vision={{
        thumbnail: async () => "sample",
      }}
      orders={[]}
      manual={jest.fn()}
      apply={jest.fn()}
    />,
  );
  await press("Test shot");
  await screen.findByRole("switch", { name: "Keep photo with meal" });
  expect(screen.queryByLabelText(/Approximate position/)).toBeNull();
});

test("two visible sandwiches can be scaled to one without logging both or counting sandwich bread as another dish", async () => {
  const foods = ["Sandwich bread", "Ham"].map((name) => ({
    name,
    amount: 100,
    basis: 100,
    values: { energy: 200, protein: 8, sodium: 600 },
  }));
  const apply = jest.fn();
  const view = () => (
    <Portions
      photo="AAAA"
      dish="Ham sandwich"
      foods={foods}
      portion="2 toasted sandwiches, about 1 serving total"
      details={[]}
      cost=""
      price={jest.fn()}
      apply={apply}
      cloud
    />
  );
  await render(view());
  expect(screen.queryByText(/Check the whole dish/)).toBeNull();
  await press("1 sandwich");
  expect(screen.getByText("One of two sandwiches")).toBeTruthy();
  expect(screen.getByText("About 100 g in total")).toBeTruthy();
  expect(screen.getAllByText("200").length).toBeGreaterThan(0);
  expect(screen.getAllByText("8 g").length).toBeGreaterThan(0);
  expect(screen.getByText("600 mg")).toBeTruthy();
  await screen.rerender(view());
  expect(
    screen.getByLabelText("Inspect Ham").props.accessibilityHint,
  ).toContain("50 grams");
  expect(screen.getByText("About 100 g in total")).toBeTruthy();
  await press("2 sandwiches");
  expect(screen.getByText("About 200 g in total")).toBeTruthy();
  expect(apply).not.toHaveBeenCalled();
});

test("an offline name without a local recipe explains the missing estimate after a scan limit", async () => {
  const scan = jest.fn(async () => {
    throw new Error("Scan: Scan limit reached. Use offline portions.");
  });
  const manual = jest.fn();
  await render(
    <MealCamera
      leave={jest.fn()}
      camera={camera}
      login={Object.assign(async () => scan, { resume: () => scan })}
      vision={{
        thumbnail: async () => "sample",
        classify: async () => [{ name: "Unlisted synthetic dish", score: 0.9 }],
      }}
      orders={[]}
      apply={jest.fn()}
      manual={manual}
    />,
  );
  await press("Test shot");
  await screen.findByText(/Scan limit reached/);
  await press("Estimate offline");
  await screen.findByText(/Unsure about “Unlisted synthetic dish”/);
  expect(screen.getByText(/No offline nutrition match/)).toBeTruthy();
  expect(screen.queryByText("Add to today")).toBeNull();
  await press("Enter manually");
  expect(manual).toHaveBeenCalledWith("sample");
});
test("unsupported high score keeps other usable suggestions", async () => {
  const classify = async () => [
    { name: "Unsupported synthetic dish", score: 210 / 256 },
    { name: "Char kway teow", score: 31 / 256 },
  ];
  await render(
    <MealCamera
      leave={jest.fn()}
      camera={camera}
      vision={{ classify }}
      orders={[]}
      manual={jest.fn()}
      apply={jest.fn()}
    />,
  );
  await press("Test shot");
  await screen.findByText(/Not sure which dish/);
  expect(screen.queryByText("Add to today")).toBeNull();
  await press("Char kway teow");
  expect(screen.getByText("Add to today")).toBeTruthy();
});

test("replace a mistaken cloud dish locally without saving, resending or inheriting its ingredients", async () => {
  const base = example("plate");
  if (base.mode !== "plate") throw Error();
  const scan = jest.fn(async () => ({
    ...base,
    dish: "Wrong meal",
    items: base.items.map((i) => ({ ...i, point: { x: 50, y: 52 } })),
  }));
  const apply = jest.fn();
  await render(
    <MealCamera
      leave={jest.fn()}
      camera={camera}
      vision={{ thumbnail: async () => "sample" }}
      login={Object.assign(async () => scan, { resume: () => scan })}
      orders={[]}
      manual={jest.fn()}
      apply={apply}
    />,
  );
  await press("Test shot");
  await screen.findByText("Wrong meal");
  await press("Price");
  await type("Meal price", "4.20");
  await press("Not this dish?");
  await type("Change dish", "laksa");
  await press("laksa");
  expect(screen.getByText("Offline estimate")).toBeTruthy();
  expect(screen.queryByText("Wrong meal")).toBeNull();
  expect(apply).not.toHaveBeenCalled();
  await press("Add to today");
  expect(scan).toHaveBeenCalledTimes(1);
  expect(apply.mock.calls[0].slice(1, 5)).toEqual([
    "4.20",
    false,
    "laksa",
    "sample",
  ]);
  expect(
    apply.mock.calls[0][5].every((l: { point: unknown }) => l.point === null),
  ).toBe(true);
});

async function noodleSoup() {
  const apply = jest.fn();
  const foods = [
    {
      name: "Noodles",
      amount: 140,
      basis: 100,
      values: { energy: 100, protein: 4 },
    },
    {
      name: "Broth",
      amount: 300,
      basis: 100,
      values: { energy: 10, protein: 1, sodium: 300 },
    },
  ];
  await render(
    <Portions
      photo="AAAA"
      dish="Noodle soup"
      foods={foods}
      details={[]}
      apply={apply}
      cost=""
      price={jest.fn()}
      cloud
    />,
  );
  return { apply, foods };
}

test("removing the last solid preserves the amount of broth actually consumed", async () => {
  const { apply, foods } = await noodleSoup();
  await press("Half the broth");
  await press("Weigh or edit the meal");
  await press("Inspect Noodles");
  await press("Remove Noodles");
  expect(screen.getByText("About 150 g in total")).toBeTruthy();
  await press("Add to today");
  expect(apply.mock.calls[0][0]).toEqual([{ ...foods[1], amount: 150 }]);
});

test("broth amounts change independently without reducing the noodles or saving automatically", async () => {
  const { apply, foods } = await noodleSoup();
  expect(screen.getByText(/How much broth/)).toBeTruthy();
  await press("Half the broth");
  expect(screen.getByText("About 290 g in total")).toBeTruthy();
  await press("Half the broth");
  expect(screen.getByText("About 290 g in total")).toBeTruthy();
  await press("No broth");
  expect(screen.getByText("About 140 g in total")).toBeTruthy();
  await press("All the broth");
  expect(screen.getByText("About 440 g in total")).toBeTruthy();
  await press("Half plate");
  await press("Half the broth");
  expect(screen.getByText("About 145 g in total")).toBeTruthy();
  expect(apply).not.toHaveBeenCalled();
  await press("No broth");
  await press("Add to today");
  expect(apply.mock.calls[0][0]).toEqual([{ ...foods[0], amount: 70 }]);
});

test("offline egg lookup names the exact preparation before using its nutrients", async () => {
  const apply = jest.fn();
  await render(
    <MealCamera
      leave={jest.fn()}
      camera={camera}
      manual={jest.fn()}
      orders={[]}
      vision={{ classify: async () => [] }}
      apply={apply}
    />,
  );
  await type("Dish name (optional)", "egg");
  await press("Test shot");
  await screen.findByText(/Choose a matching dish/);
  expect(screen.queryByLabelText("egg")).toBeNull();
  expect(
    screen.getAllByRole("button", { name: /^scrambled eggs$/i }),
  ).toHaveLength(1);
  expect(screen.getByLabelText("Egg noodles")).toBeTruthy();
  await press("Boiled egg");
  expect(screen.getByText(/Shown for 100 g/)).toBeTruthy();
  expect(apply).not.toHaveBeenCalled();
  await press("Add to today");
  expect(apply.mock.calls[0][0][0].source.id).toBe("173424");
});
test("a typed dish can replace a wrong guess before confirmation without another upload", async () => {
  const base = example("plate");
  if (base.mode !== "plate") throw Error();
  const scan = jest.fn(async () => ({ ...base, dish: "Fried pastry" }));
  const apply = jest.fn();
  await render(
    <MealCamera
      leave={jest.fn()}
      camera={camera}
      login={Object.assign(async () => scan, { resume: () => scan })}
      orders={[]}
      manual={jest.fn()}
      apply={apply}
    />,
  );
  await type("Dish name (optional)", "Pisang goreng");
  await press("Test shot");
  await screen.findByText("Fried pastry");
  await press("Use Pisang goreng instead");
  expect(screen.getByText("About 65 g in total")).toBeTruthy();
  expect(screen.queryByText("Fried pastry")).toBeNull();
  expect(apply).not.toHaveBeenCalled();
  await press("Add to today");
  expect(apply.mock.calls[0][0][0].amount).toBe(65);
  expect(scan).toHaveBeenCalledTimes(1);
});
test("a satay count is optional and reversible, with the original sauce left intact", async () => {
  const apply = jest.fn();
  const meat = {
    name: "Grilled meat satay",
    basis: 100,
    amount: 150,
    values: { energy: 200 },
  };
  const foods = [meat, { ...meat, name: "Peanut sauce", amount: 30 }];
  await render(
    <Portions
      photo="AAAA"
      dish="Grilled meat satay"
      foods={foods}
      portion="About 5 skewers, roughly 180 g total including sauce"
      cloud
      cost=""
      price={jest.fn()}
      details={[]}
      apply={apply}
    />,
  );
  const use = "5 chicken sticks (75 g)";
  expect(screen.getByText("About 180 g in total")).toBeTruthy();
  await press(use);
  expect(screen.getByText("About 105 g in total")).toBeTruthy();
  await press("Weigh or edit the meal");
  await press("Undo changes");
  expect(screen.getByText("About 180 g in total")).toBeTruthy();
  expect(apply).not.toHaveBeenCalled();
  await press(use);
  await press("Add to today");
  expect(apply.mock.calls[0][0][1]).toEqual(foods[1]);
});

test("laksa says the gravy is included and compares sodium at equal weight using a custom limit", async () => {
  await render(
    <MealCamera
      leave={jest.fn()}
      sodiumLimit={1200}
      camera={camera}
      orders={[]}
      manual={jest.fn()}
      apply={jest.fn()}
    />,
  );
  await type("Dish name (optional)", "Laksa");
  await press("Test shot");
  await screen.findByText(/Includes the gravy/);
  await press("Compare with a Singapore serving");
  expect(screen.getByText(/1,380 mg sodium/)).toBeTruthy();
  await press("Use study estimate");
  expect(
    screen.getByText(/more than your daily limit of 1,200 mg/),
  ).toBeTruthy();
  expect(screen.queryByText(/Includes the gravy/)).toBeNull();
  expect(screen.queryByText(/nutrition comes from the ingredients/)).toBeNull();
  await press("Return to ingredients");
  expect(screen.getByText(/Includes the gravy/)).toBeTruthy();
});

test("photo review can exclude a meal from spending while preserving its food", async () => {
  const apply = jest.fn();
  await render(
    <MealCamera
      leave={jest.fn()}
      camera={camera}
      manual={jest.fn()}
      orders={[]}
      apply={apply}
    />,
  );
  await type("Dish name (optional)", "Mee rebus");
  await press("Test shot");
  await screen.findByText(/582 g in total/);
  await press("Price");
  await press("Price unknown");
  expect(screen.getByText("Unknown")).toBeTruthy();
  await press("Add to today");
  expect(apply.mock.calls[0][1]).toBeNull();
  expect(apply.mock.calls[0][0][0].amount).toBe(582);
});

test("an edible fried chicken reference changes only the selected portion", async () => {
  const apply = jest.fn();
  const foods = [
    {
      name: "Fried chicken",
      basis: 100,
      amount: 150,
      values: { energy: 268, protein: 22 },
    },
    { name: "Rice", basis: 100, amount: 180, values: { energy: 130 } },
  ];
  await render(
    <Portions
      photo="AAAA"
      dish="Rice and fried chicken"
      foods={foods}
      cloud
      cost=""
      price={jest.fn()}
      details={[]}
      apply={apply}
    />,
  );
  await press("One piece of fried chicken?");
  await press("Drumstick (70 g)");
  await press("Add to today");
  expect(apply.mock.calls[0][0]).toEqual([
    { ...foods[0], amount: 70 },
    foods[1],
  ]);
});

test("an unsure food can be changed in the warning, and a missing one added", async () => {
  const apply = jest.fn();
  await render(
    <Portions
      photo="AAAA"
      dish="Mixed rice"
      foods={[
        { name: "Rice", amount: 200, basis: 100, values: { energy: 130 } },
        { name: "Pork", amount: 80, basis: 100, values: { energy: 250 } },
      ]}
      personal={[
        { name: "Tofu puff", amount: 30, basis: 100, values: { energy: 271 } },
        {
          name: "House sambal",
          amount: 20,
          basis: 100,
          values: { energy: 150 },
        },
      ]}
      uncertain={[false, true]}
      points={[
        { x: 20, y: 20 },
        { x: 70, y: 60 },
      ]}
      details={[]}
      apply={apply}
      cost=""
      price={jest.fn()}
      cloud
    />,
  );
  await fireEvent(screen.getByTestId("marked-photo"), "layout", {
    nativeEvent: { layout: { width: 320 } },
  });
  await press("Change pork");
  await type("Pork name", "Tofu");
  await press("Use saved Tofu puff");
  expect(screen.queryByText(/^Did you have/)).toBeNull();
  // Same weight and place, new nutrients.
  expect(screen.getByLabelText("2, Tofu puff")).toBeTruthy();
  expect(
    screen.getByLabelText("Inspect Tofu puff").props.accessibilityHint,
  ).toContain("80 grams, 217 calories");
  await press("Add an ingredient");
  await type("What’s missing?", "sambal");
  await press("Use saved House sambal");
  await type("House sambal grams", "40");
  await press("Mark House sambal on photo");
  expect(screen.getByLabelText("3, House sambal")).toBeTruthy();
  await press("Inspect Rice");
  await press("Remove Rice");
  expect(screen.getByLabelText("1, Tofu puff")).toBeTruthy();
  await press("Add to today");
  const [foods, , , , , labels] = apply.mock.calls[0];
  expect(foods).toEqual([
    { name: "Tofu puff", amount: 80, basis: 100, values: { energy: 271 } },
    { name: "House sambal", amount: 40, basis: 100, values: { energy: 150 } },
  ]);
  expect(labels).toEqual([
    { point: { x: 70, y: 60 }, uncertain: false },
    { point: { x: 50, y: 50 }, uncertain: false },
  ]);
});

test("changing only a name keeps the nutrients and drops the old reference", async () => {
  const apply = jest.fn();
  await render(
    <Portions
      photo="AAAA"
      dish="Rice"
      foods={[
        {
          name: "Rice",
          amount: 200,
          basis: 100,
          values: { energy: 130 },
          source: {
            id: "1",
            revision: "2019-04-01",
            license: "CC0",
            dataset: "USDA SR Legacy 2018",
          },
        },
      ]}
      details={[]}
      apply={apply}
      cost=""
      price={jest.fn()}
      cloud
    />,
  );
  await press("Inspect Rice");
  await press("Rename Rice");
  await type("Rice name", "Grandma’s rice");
  await press("Only change the name");
  await press("Add to today");
  expect(apply.mock.calls[0][0]).toEqual([
    {
      name: "Grandma’s rice",
      amount: 200,
      basis: 100,
      values: { energy: 130 },
    },
  ]);
});

test("a food picked on the photo, in the strip or in the table shares one weight", async () => {
  const apply = jest.fn();
  await render(
    <Portions
      dish="Nasi lemak"
      photo="AAAA"
      foods={[
        { name: "Rice", amount: 200, basis: 100, values: { energy: 130 } },
        { name: "Egg", amount: 50, basis: 100, values: { energy: 150 } },
      ]}
      points={[
        { x: 60, y: 50 },
        { x: 20, y: 30 },
      ]}
      details={[]}
      apply={apply}
      cost=""
      price={jest.fn()}
      cloud
    />,
  );
  await fireEvent(screen.getByTestId("marked-photo"), "layout", {
    nativeEvent: { layout: { width: 320 } },
  });
  // The totals come first. A food opens when it is chosen.
  expect(screen.queryByLabelText("Rice grams")).toBeNull();
  await press("1, Rice");
  expect(screen.getByLabelText("Rice grams").props.value).toBe("200");
  await press("Hide names");
  await press("Show names");
  await press("Select Egg");
  await press("Half Egg");
  expect(screen.getByText("of 50 g served")).toBeTruthy();
  await press("Less Egg");
  await press("More Egg");
  expect(screen.getByLabelText("Egg grams").props.value).toBe("25");
  await fireEvent(
    screen.getByLabelText("Weight of Egg"),
    "accessibilityAction",
    {
      nativeEvent: { actionName: "increment" },
    },
  );
  expect(screen.getByLabelText("Egg grams").props.value).toBe("27");
  await press("Reset Egg");
  await press("1, Rice");
  expect(screen.getByLabelText("Rice grams").props.value).toBe("200");
  await press("Move dot");
  await press("Hide dot");
  await press("Inspect Egg");
  await press("Add to today");
  expect(
    apply.mock.calls[0][0].map((f: { amount: number }) => f.amount),
  ).toEqual([200, 50]);
  expect(apply.mock.calls[0][5][0].point).toBeNull();
});

test("the ruler follows a slow slide without being scrolled back", async () => {
  jest.useFakeTimers();
  let latest = 0;
  function Weight() {
    const [grams, change] = useState((latest = 200));
    latest = grams;
    return <GramRuler name="Rice" grams={grams} whole={200} change={change} />;
  }
  await render(<Weight />);
  const ruler = () => screen.getByTestId("gram-ruler");
  const at = (x: number) => ({ nativeEvent: { contentOffset: { x, y: 0 } } });
  const start = ruler().props.contentOffset;
  await fireEvent(ruler(), "scrollBeginDrag", at(320));
  for (const x of [312, 290, 250, 216]) {
    await fireEvent.scroll(ruler(), at(x));
    expect(ruler().props.contentOffset).toBe(start);
  }
  expect(latest).toBe(135);
  // The finger lifts a little further on, with no scroll event in between.
  await fireEvent(ruler(), "scrollEndDrag", at(208));
  await act(async () => jest.advanceTimersByTime(100));
  expect(latest).toBe(130);
  jest.useRealTimers();
});

test("the page stays still while a dot is being moved", async () => {
  const tell = jest.fn();
  const view = await render(
    <PageTaskContext.Provider value={tell}>
      <Portions
        dish="Rice and egg"
        photo="sample"
        details={["", ""]}
        points={[
          { x: 40, y: 40 },
          { x: 70, y: 60 },
        ]}
        foods={[
          { name: "Rice", amount: 200, basis: 100, values: { energy: 130 } },
          { name: "Egg", amount: 50, basis: 100, values: { energy: 144 } },
        ]}
        apply={jest.fn()}
        cloud
        cost=""
        price={jest.fn()}
      />
    </PageTaskContext.Provider>,
  );
  await fireEvent(screen.getByTestId("marked-photo"), "layout", {
    nativeEvent: { layout: { width: 360 } },
  });
  await press("Inspect Rice");
  for (const leave of ["Done", "Cancel", "Hide dot"]) {
    await press("Move dot");
    expect(tell.mock.lastCall![0]).toMatchObject({ still: true });
    await press(leave);
    expect(tell).toHaveBeenLastCalledWith(undefined);
  }
  // Android's Back button works like Cancel.
  await press("Inspect Egg");
  await press("Move dot");
  await act(async () => tell.mock.lastCall![0].leave());
  expect(screen.queryByTestId("move-area")).toBeNull();
  await press("Move dot");
  await view.unmount();
  expect(tell).toHaveBeenLastCalledWith(undefined);
});

test("the button for the names stays off the dots", async () => {
  const at = async (points: { x: number; y: number }[]) => {
    const view = await render(
      <MarkedPhoto
        photo="sample"
        description="Meal"
        rows={points.map((point, id) => ({
          id,
          point,
          food: { name: "Egg", amount: 50, basis: 100, values: {} },
        }))}
        focus={null}
        inspect={jest.fn()}
      />,
    );
    await fireEvent(screen.getByTestId("marked-photo"), "layout", {
      nativeEvent: { layout: { width: 360 } },
    });
    const { left, right, top, bottom } = StyleSheet.flatten(
      screen.getByRole("button", { name: "Hide names" }).props.style,
    );
    await view.unmount();
    return { left, right, top, bottom };
  };
  const left = { x: 10, y: 95 };
  const right = { x: 90, y: 95 };
  expect(await at([{ x: 50, y: 50 }])).toMatchObject({ left: 8, bottom: 4 });
  expect(await at([left])).toMatchObject({ right: 8, bottom: 4 });
  expect(await at([left, right])).toMatchObject({ left: 8, top: 4 });
});

test("a scanned photo can be changed to a dish but not to one ingredient", () => {
  expect(dishChoices("char siu bao", [], true)).toContain("Char siew pau");
  expect(dishChoices("salmon", [], true)).not.toContain("Salmon");
  expect(dishChoices("salmon", [], false)).toContain("Salmon");
  expect(dishChoices("potatoes", [], false)[0]).toBe("Boiled potato");
});

test("extra or less oil changes the totals and never adds up", async () => {
  const apply = jest.fn();
  const food = (name: string, amount: number, values: Food["values"]) => ({
    name,
    basis: 100,
    amount,
    values,
  });
  const foods = [
    food("White rice", 200, { energy: 130, protein: 3, fat: 0.3 }),
    food("Fried chicken", 100, { energy: 250, protein: 25, fat: 15 }),
    food("Sambal", 40, { energy: 150, protein: 2, fat: 10, sodium: 900 }),
  ];
  await render(
    <Portions
      dish="Chicken with rice"
      photo=""
      foods={foods}
      details={["Steamed", "Seasoned and fried", "Chilli paste"]}
      apply={apply}
      cost=""
      price={jest.fn()}
      cloud
    />,
  );
  const saved = async () => {
    await press("Add to today");
    return apply.mock.lastCall![0] as Food[];
  };
  expect(await saved()).toEqual(foods);
  await press("Oil and gravy, Less");
  await press("Oil and gravy, Extra");
  // 9 kcal for each of 4.5 g of fat, and 12 g more sambal.
  expect(screen.getByText(/^Adds about 59 kcal/)).toBeTruthy();
  let [rice, chicken, sambal] = await saved();
  expect(rice).toEqual(foods[0]);
  expect(chicken!.values).toMatchObject({ fat: 19.5, energy: 290.5 });
  expect(sambal).toEqual({ ...foods[2], amount: 52 });
  // Half of the richer plate, then back to a usual one.
  await press("Half plate");
  await press("Oil and gravy, Normal");
  [rice, chicken, sambal] = await saved();
  expect([rice, chicken, sambal].map((f) => f!.amount)).toEqual([100, 50, 20]);
  expect(chicken!.values).toEqual(foods[1]!.values);
});

test("a plate without oil or gravy never asks about them", async () => {
  await render(
    <Portions
      dish="Fruit"
      photo=""
      foods={[
        { name: "Banana", basis: 100, amount: 100, values: { energy: 89 } },
      ]}
      details={["Peeled"]}
      apply={jest.fn()}
      cost=""
      price={jest.fn()}
      currency="MYR"
      cloud
    />,
  );
  expect(screen.queryByText("Normal")).toBeNull();
  // A snack is not priced like a whole meal.
  expect(screen.getByText("About RM\u00a02.50")).toBeTruthy();
});

test("the review shows which meal a photo is for and lets me change it", async () => {
  function Shell() {
    const [kind, setKind] = useState<MealKind | undefined>("lunch");
    return (
      <MealCamera
        leave={jest.fn()}
        camera={camera}
        vision={{ classify: async () => [{ name: "Laksa", score: 0.9 }] }}
        orders={[]}
        apply={jest.fn()}
        manual={jest.fn()}
        kind={kind}
        changeKind={setKind}
      />
    );
  }
  await render(
    <ActionBarHost>
      {(bar) => (
        <>
          <Shell />
          {bar}
        </>
      )}
    </ActionBarHost>,
  );
  await press("Test shot");
  await screen.findAllByRole("button", { name: "Meal, Lunch" });
  await press("Meal, Supper");
  // Once in the choices, and once beside the button that saves.
  expect(screen.getAllByRole("button", { name: "Meal, Supper" })).toHaveLength(
    2,
  );
  expect(screen.getAllByRole("button", { name: "Meal, Lunch" })).toHaveLength(
    1,
  );
});

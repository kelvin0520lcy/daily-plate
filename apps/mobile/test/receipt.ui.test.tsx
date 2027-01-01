import { costs } from "../src/features/diary/Receipt";
import type { Goals, Purchase } from "@diary/core";

const paid = (cents: number, currency: "MYR" | "SGD" = "MYR"): Purchase => ({
  kind: "paid",
  cents,
  currency,
  date: "2026-07-01",
});
const about = (cents: number): Purchase => ({
  kind: "estimated",
  cents,
  currency: "MYR",
});
const bill = (
  purchases: (Purchase | undefined)[],
  limits: Goals["limits"] = {},
) => {
  const { lines, notes } = costs(
    purchases.map((purchase) => ({ purchase })),
    { day: "2026-07-01", targets: {}, pins: [], limits },
  );
  return [
    ...lines.map(({ name, value }) =>
      [name, value].filter(Boolean).join(" ").replace("\u00a0", " "),
    ),
    ...notes,
  ];
};

test("the receipt keeps estimates, currencies and missing prices apart", () => {
  expect(bill([paid(550), about(900)], { MYR: 2500 })).toEqual([
    "Paid RM 5.50",
    "Estimated RM 9.00",
    "Budget RM 25.00",
  ]);
  expect(bill([paid(550), paid(400, "SGD")])).toEqual([
    "Paid S$4.00",
    "Paid RM 5.50",
  ]);
  expect(bill([paid(2000), paid(950), undefined], { MYR: 2500 })).toEqual([
    "Paid RM 29.50",
    "Budget RM 25.00",
    "Over by RM 4.50",
    "1 price missing",
  ]);
  // An estimate may be wrong, so the amount over can't be exact.
  expect(bill([paid(320), about(2700)], { MYR: 3000 })).toEqual([
    "Paid RM 3.20",
    "Estimated RM 27.00",
    "Budget RM 30.00",
    "About RM 0.20 over",
  ]);
  // Nothing is claimed as paid when no price is known.
  expect(bill([undefined, undefined], { MYR: 2500 })).toEqual([
    "Budget RM 25.00",
    "2 prices missing",
  ]);
  expect(bill([undefined])).toEqual(["1 price missing"]);
  expect(bill([{ kind: "prepaid" }])).toEqual(["1 meal prepaid"]);
  expect(bill([])).toEqual([]);
});

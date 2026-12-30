import { readable, type Profile } from "@diary/core";
import type { Contents } from "../backup/portable";

export type Copy = { data: Contents; removed: string[] };
export type Choice = "phone" | "cloud";
type Meal = Contents["records"]["meals"][number];
type Order = Contents["records"]["orders"][number];
type Goal = Contents["records"]["goals"][number];
type Entry =
  | { kind: "meal"; meal: Meal; image?: Contents["meals"][number] }
  | { kind: "order"; versions: Order[]; image?: Contents["orders"][number] }
  | { kind: "goal"; goal: Goal }
  | { kind: "profile"; profile: Profile };
function index(copy?: Copy) {
  const rows = new Map<string, Entry>();
  if (!copy) return rows;
  const meals = new Map(copy.data.meals.map((m) => [m.meal, m])),
    orders = new Map(copy.data.orders.map((o) => [o.id, o]));
  for (const meal of copy.data.records.meals)
    rows.set("meal:" + meal.id, {
      kind: "meal",
      meal,
      image: meals.get(meal.id),
    });
  for (const o of copy.data.records.orders) {
    const key = "order:" + o.id;
    const found = rows.get(key);
    if (found?.kind === "order") found.versions.push(o);
    else
      rows.set(key, { kind: "order", versions: [o], image: orders.get(o.id) });
  }
  for (const goal of copy.data.records.goals)
    rows.set("goal:" + goal.day, { kind: "goal", goal });
  const { profile } = copy.data.records;
  if (profile) rows.set("profile:me", { kind: "profile", profile });
  return rows;
}
const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
function describe(row?: Entry) {
  if (!row) return "deleted";
  switch (row.kind) {
    case "meal":
      return (
        row.meal.day +
        ", " +
        row.meal.items
          .map((i) => readable(i.name) + " " + i.amount + " g")
          .join(", ")
          .slice(0, 110)
      );
    case "order":
      return (
        readable(row.versions.at(-1)!.title) +
        ", version " +
        row.versions.length
      );
    case "goal":
      return row.goal.day + ", " + JSON.stringify(row.goal.targets);
    case "profile":
      return row.profile.heightCm + " cm, " + row.profile.weightKg + " kg";
  }
}
export function reconcile(
  base: Copy | undefined,
  phone: Contents,
  cloud: Copy | undefined,
  choice?: Choice,
) {
  const prior = index(base),
    local = index({ data: phone, removed: [] }),
    remote = index(cloud);
  const removed = new Set(cloud?.removed);
  const conflicts: string[] = [];
  const data: Contents = {
    format: 2,
    records: {
      version: 1,
      meals: [],
      goals: [],
      orders: [],
      receipts: [
        ...new Set([
          ...phone.records.receipts,
          ...(cloud?.data.records.receipts ?? []),
        ]),
      ].sort(),
    },
    meals: [],
    orders: [],
  };
  for (const key of new Set([
    ...prior.keys(),
    ...local.keys(),
    ...remote.keys(),
  ])) {
    const p = local.get(key),
      c = remote.get(key),
      b = prior.get(key);
    const [left, right, old] = [p, c, b].map((v) => JSON.stringify(v));
    let winner: Entry | undefined;
    if (left === right) winner = p;
    else if (left === old) winner = c;
    else if (right === old && !(removed.has(key) && !b)) winner = p;
    else {
      conflicts.push(
        key.split(":")[0] +
          ". On this phone: " +
          describe(p) +
          ". In the cloud: " +
          describe(c),
      );
      winner = choice === "cloud" ? c : p;
    }
    if (!winner) {
      removed.add(key);
      continue;
    }
    removed.delete(key);
    switch (winner.kind) {
      case "meal":
        data.records.meals.push(winner.meal);
        if (winner.image) data.meals.push(winner.image);
        break;
      case "order":
        data.records.orders.push(...winner.versions);
        if (winner.image) data.orders.push(winner.image);
        break;
      case "goal":
        data.records.goals.push(winner.goal);
        break;
      case "profile":
        data.records.profile = winner.profile;
        break;
    }
  }
  data.records.meals.sort(
    (a, b) =>
      cmp(a.day, b.day) || cmp(b.createdAt, a.createdAt) || cmp(a.id, b.id),
  );
  data.records.orders.sort((a, b) => cmp(a.id, b.id) || a.version - b.version);
  data.records.goals.sort((a, b) => cmp(b.day, a.day));
  data.meals.sort((a, b) => cmp(a.meal, b.meal));
  data.orders.sort((a, b) => cmp(a.id, b.id));
  return { copy: { data, removed: [...removed].sort() }, conflicts };
}

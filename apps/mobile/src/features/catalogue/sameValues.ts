import { keys, type Food } from "@diary/core";

type Label = Pick<Food, "basis" | "values">;

/** The same label. Only the weight eaten may differ, and unknown isn't zero. */
export function sameValues(a: Label, b: Label) {
  return (
    a.basis === b.basis && keys.every((key) => a.values[key] === b.values[key])
  );
}

import type { Profile } from "@diary/core";

/** The answers in Profile, in the words the page uses. */
export type Option<T extends string> = {
  value: T;
  label: string;
  note?: string;
};
export const sexes: Option<Profile["sex"]>[] = [
  { value: "female", label: "Female" },
  { value: "male", label: "Male" },
  { value: "unspecified", label: "Prefer not to say" },
];
export const activities: Option<Profile["activity"]>[] = [
  {
    value: "low",
    label: "Mostly sitting",
    note: "Desk work or study, little exercise",
  },
  {
    value: "moderate",
    label: "Moderately active",
    note: "On your feet often, or some exercise each week",
  },
  {
    value: "active",
    label: "Active",
    note: "Physical work, or exercise most days",
  },
  {
    value: "high",
    label: "Very active",
    note: "Heavy physical work or hard training every day",
  },
];
export const aims: Option<Profile["aim"]>[] = [
  {
    value: "cut",
    label: "Cut",
    note: "Lose fat and keep muscle, with strength training",
  },
  {
    value: "gain",
    label: "Build muscle",
    note: "Eat more to grow, with strength training",
  },
  {
    value: "recomp",
    label: "Lose fat and build muscle",
    note: "Slower at both, with strength training",
  },
  {
    value: "lose",
    label: "Lose weight",
    note: "Without strength training",
  },
  { value: "maintain", label: "Stay at this weight" },
];
export const labelOf = <T extends string>(options: Option<T>[], value: T) =>
  options.find((one) => one.value === value)?.label ?? "";

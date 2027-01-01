import { profileLimits, readDecimal, type Profile } from "@diary/core";

export type Form = Partial<Pick<Profile, "sex" | "activity" | "aim">> & {
  birthYear: string;
  heightCm: string;
  weightKg: string;
  care: boolean;
};
export type Errors = Partial<Record<keyof Form, string>>;

export function formFrom(saved?: Profile): Form {
  return {
    ...saved,
    birthYear: String(saved?.birthYear ?? ""),
    heightCm: String(saved?.heightCm ?? ""),
    weightKg: String(saved?.weightKg ?? ""),
    care: saved?.care ?? false,
  };
}
/** Nothing about the body is filled in, as when someone only gives a name. */
export const isEmpty = (form: Form) =>
  JSON.stringify(form) === JSON.stringify(formFrom());
export function check(form: Form, year: number) {
  const errors: Errors = {};
  const number = (
    key: "birthYear" | "heightCm" | "weightKg",
    max: number,
    unit = "",
  ) => {
    const n = readDecimal(form[key]);
    const [min] = profileLimits[key];
    if (!(n >= min && n <= max) || (key === "birthYear" && n % 1))
      errors[key] = "Use a number from " + min + " to " + max + unit + ".";
    return n;
  };
  const birthYear = number("birthYear", year);
  const heightCm = number("heightCm", profileLimits.heightCm[1], " cm");
  const weightKg = number("weightKg", profileLimits.weightKg[1], " kg");
  const { sex, activity, aim, care } = form;
  if (!sex) errors.sex = "Choose one.";
  if (!activity) errors.activity = "Choose the closest match.";
  if (!aim) errors.aim = "Choose one.";
  const profile: Profile | undefined =
    Object.keys(errors).length || !sex || !activity || !aim
      ? undefined
      : { birthYear, heightCm, weightKg, sex, activity, aim, care };
  return { profile, errors };
}

import type { Values } from "./nutrition";

// Sources and the reasons for each choice: docs/decisions/profile-estimates.md
export const sexes = ["female", "male", "unspecified"] as const;
export const activities = ["low", "moderate", "active", "high"] as const;
export const aims = ["lose", "maintain", "gain"] as const;
export type Profile = {
  birthYear: number;
  heightCm: number;
  weightKg: number;
  sex: (typeof sexes)[number];
  activity: (typeof activities)[number];
  aim: (typeof aims)[number];
  /** Pregnancy or a condition the formulas don't fit. Which one is not kept. */
  care: boolean;
};
export const profileLimits = {
  birthYear: [1900, 2200],
  heightCm: [100, 250],
  weightKg: [25, 350],
} as const;
export const activityLevel = {
  low: 1.4,
  moderate: 1.6,
  active: 1.8,
  high: 2,
} as const;

export type Needs =
  | { kind: "unavailable"; reason: string }
  | {
      kind: "ready";
      targets: Values;
      /** Energy at complete rest, before activity. */
      resting: number;
      maintenance: number;
      proteinPerKg: number;
      notes: string[];
    };
const round = (n: number, step: number) => Math.round(n / step) * step;

/** Adult estimate from published formulas. Runs on the phone, with no AI. */
export function estimateNeeds(profile: Profile, year: number): Needs {
  const { heightCm, weightKg, sex, aim } = profile;
  const age = year - profile.birthYear;
  if (profile.care)
    return {
      kind: "unavailable",
      reason:
        "These formulas don’t fit pregnancy, breastfeeding or conditions that change what you should eat. Ask your doctor or dietitian for targets, then enter them in Daily goals.",
    };
  // Only the birth year is known, so 19 this year means at least 18 today.
  if (age < 19)
    return {
      kind: "unavailable",
      reason:
        "These formulas are for adults, from the year you turn 19. Growing bodies need different amounts, so ask a doctor or dietitian.",
    };
  const bmi = weightKg / (heightCm / 100) ** 2;
  if (aim === "lose" && bmi < 18.5)
    return {
      kind: "unavailable",
      reason:
        "Your weight is already low for your height, so there is no estimate for losing weight. Choose another aim, or talk to a doctor.",
    };
  const constant = { male: 5, female: -161, unspecified: -78 }[sex];
  const resting = 10 * weightKg + 6.25 * heightCm - 5 * age + constant;
  const maintenance = resting * activityLevel[profile.activity];
  const floor = sex === "female" ? 1200 : 1500;
  if (aim === "lose" && maintenance <= floor)
    return {
      kind: "unavailable",
      reason:
        "You already need few calories, so eating less could leave you short of nutrients. Choose another aim, or talk to a dietitian.",
    };
  const notes: string[] = [];
  let kcal = maintenance;
  if (aim === "gain") kcal += 360;
  // 23 is where raised risk starts for Asian adults (WHO, 2004).
  if (aim === "lose" && bmi < 23)
    notes.push("Your weight is already in the healthy range for your height.");
  if (aim === "lose") {
    kcal = Math.max(floor, maintenance - 500);
    if (kcal === floor)
      notes.push(
        "Kept at " +
          floor.toLocaleString("en-US") +
          " kcal, the lowest this estimate goes.",
      );
  }
  const energy = round(kcal, 50);
  const daily = age >= 50 ? 1.2 : 0.8;
  const proteinPerKg = { lose: 1.2, maintain: daily, gain: 1.6 }[aim];
  // Extra body fat needs little extra protein.
  const counted = Math.min(weightKg, 30 * (heightCm / 100) ** 2);
  if (counted < weightKg)
    notes.push(
      "Protein counts " +
        Math.round(counted) +
        " kg of your weight, because body fat needs little extra protein.",
    );
  if (age > 78)
    notes.push(
      "The calorie formula was tested up to age 78, so treat this as a rough guide.",
    );
  if (sex === "unspecified")
    notes.push("Uses the midpoint between the female and male formulas.");
  const protein = round(counted * proteinPerKg, 5);
  // Fat gives way first so carbohydrate stays at 45% of energy where it can.
  const fatShare = Math.min(0.3, Math.max(0.2, 0.55 - (protein * 4) / energy));
  const fat = round((energy * fatShare) / 9, 5);
  return {
    kind: "ready",
    resting: round(resting, 10),
    maintenance: round(maintenance, 10),
    proteinPerKg,
    notes,
    targets: {
      energy,
      protein,
      carbs: round((energy - protein * 4 - fat * 9) / 4, 5),
      fat,
      fibre: 25,
      sodium: 2000,
      saturatedFat: Math.floor((energy * 0.1) / 9),
    },
  };
}

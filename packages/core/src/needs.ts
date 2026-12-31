import type { Values } from "./nutrition";

// Sources and the reasons for each choice: docs/decisions/profile-estimates.md
export const sexes = ["female", "male", "unspecified"] as const;
export const activities = ["low", "moderate", "active", "high"] as const;
export const aims = ["lose", "cut", "recomp", "maintain", "gain"] as const;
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
/**
 * Who the estimate is for. The formula was tested on adults of 19 to 78. The
 * other limits are our own, set to catch typing mistakes and bodies that need
 * a professional. Outside them there is no estimate at all, never a capped one.
 */
export const supported = {
  age: [19, 78],
  heightCm: [140, 210],
  bmi: [16, 50],
  leastEnergy: 1200,
} as const;
export const activityLevel = {
  low: 1.4,
  moderate: 1.6,
  active: 1.8,
  high: 2,
} as const;

/** Daily calories added or removed for each fitness goal. */
export const energyChange = {
  lose: -500,
  cut: -500,
  recomp: -250,
  maintain: 0,
  gain: 360,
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

/** Shares what protein leaves between fat and carbohydrate. */
function split(energy: number, protein: number) {
  // Fat gives way first so carbohydrate stays at 45% of energy where it can.
  const share = Math.min(0.3, Math.max(0.2, 0.55 - (protein * 4) / energy));
  const fat = round((energy * share) / 9, 5);
  return {
    fat,
    carbs: round((energy - protein * 4 - fat * 9) / 4, 5),
    saturatedFat: Math.floor((energy * 0.1) / 9),
  };
}

/** The estimate for someone who keeps goals of their own, so all add up. */
export function fitAround(estimate: Values, own: Values): Values {
  const energy = own.energy ?? estimate.energy;
  if (!energy) return estimate;
  const most = Math.floor((energy * 0.35) / 4 / 5) * 5;
  const protein = own.protein ?? Math.min(estimate.protein ?? most, most);
  const shares: Values = split(energy, protein);
  const left = energy - protein * 4;
  if (own.fat !== undefined) shares.carbs = round((left - own.fat * 9) / 4, 5);
  else if (own.carbs !== undefined)
    shares.fat = round((left - own.carbs * 4) / 9, 5);
  const fitted: Values = { ...estimate, protein, ...shares };
  // Goals that already use up the calories leave nothing to suggest.
  if (!(fitted.carbs! > 0)) delete fitted.carbs;
  if (!(fitted.fat! > 0)) delete fitted.fat;
  return { ...fitted, ...own };
}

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
  if (age < supported.age[0])
    return {
      kind: "unavailable",
      reason:
        "These formulas are for adults, from the year you turn 19. Growing bodies need different amounts, so ask a doctor or dietitian.",
    };
  if (age > supported.age[1])
    return {
      kind: "unavailable",
      reason:
        "The calorie formula was only tested up to age 78. Ask a doctor or dietitian for targets, then enter them in Daily goals.",
    };
  const bmi = weightKg / (heightCm / 100) ** 2;
  if (
    heightCm < supported.heightCm[0] ||
    heightCm > supported.heightCm[1] ||
    bmi < supported.bmi[0] ||
    bmi > supported.bmi[1]
  )
    return {
      kind: "unavailable",
      reason:
        "These formulas don’t cover this height and weight. Check both numbers. If they are right, ask a doctor or dietitian for targets, then enter them in Daily goals.",
    };
  const change = energyChange[aim];
  if (change < 0 && bmi < 18.5)
    return {
      kind: "unavailable",
      reason:
        "Your weight is already low for your height, so there is no estimate for eating less. Choose another goal, or talk to a doctor.",
    };
  const constant = { male: 5, female: -161, unspecified: -78 }[sex];
  const resting = 10 * weightKg + 6.25 * heightCm - 5 * age + constant;
  const maintenance = resting * activityLevel[profile.activity];
  if (maintenance + change < supported.leastEnergy && change >= 0)
    return {
      kind: "unavailable",
      reason:
        "This comes out too low to suggest as a goal. Check your details. If they are right, ask a doctor or dietitian for targets, then enter them in Daily goals.",
    };
  const floor = sex === "female" ? 1200 : 1500;
  if (change < 0 && maintenance <= floor)
    return {
      kind: "unavailable",
      reason:
        "You already need few calories, so eating less could leave you short of nutrients. Choose another goal, or talk to a dietitian.",
    };
  const notes: string[] = [];
  let kcal = maintenance + change;
  // 23 is where raised risk starts for Asian adults (WHO, 2004).
  if (change < 0 && bmi < 23)
    notes.push("Your weight is already in the healthy range for your height.");
  if (change < 0 && kcal <= floor) {
    kcal = floor;
    notes.push(
      "Kept at " +
        floor.toLocaleString("en-US") +
        " kcal, the lowest this estimate goes.",
    );
  }
  const energy = round(kcal, 50);
  const daily = age >= 50 ? 1.2 : 0.8;
  const proteinPerKg = {
    lose: 1.2,
    cut: 2,
    recomp: 2,
    maintain: daily,
    gain: 1.6,
  }[aim];
  // Extra body fat needs little extra protein.
  const counted = Math.min(weightKg, 30 * (heightCm / 100) ** 2);
  if (counted < weightKg)
    notes.push(
      "Protein counts " +
        Math.round(counted) +
        " kg of your weight, because body fat needs little extra protein.",
    );
  if (sex === "unspecified")
    notes.push("Uses the midpoint between the female and male formulas.");
  const most = Math.floor((energy * 0.35) / 4 / 5) * 5;
  const wanted = round(counted * proteinPerKg, 5);
  const protein = Math.min(wanted, most);
  if (protein < wanted)
    notes.push(
      "Protein is kept to 35% of calories, to leave room for other food.",
    );
  return {
    kind: "ready",
    resting: round(resting, 10),
    maintenance: round(maintenance, 10),
    proteinPerKg,
    notes,
    targets: {
      energy,
      protein,
      ...split(energy, protein),
      fibre: 25,
      sodium: 2000,
    },
  };
}

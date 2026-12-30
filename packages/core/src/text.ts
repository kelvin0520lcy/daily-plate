import { amount, display } from "./nutrition";

/**
 * Older diaries hold names such as "Kaya · MyFCD" and dish titles joined with
 * dots. Show them as written text without changing what is stored.
 */
export function readable(text: string) {
  return text
    .replace(/ · (MyFCD|SG study|recipe estimate)(?=$| ·|,)/g, " ($1)")
    .replace(/\s*·\s*/g, ", ");
}
/** Joins what is known: "Maxwell, Today". Empty parts are left out. */
export function listed(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(", ");
}
/** The two numbers shown on every meal, naming one the label left out. */
export function mealNumbers(energy: number | null, protein: number | null) {
  if (energy === null && protein === null)
    return "Calories and protein not known";
  return listed(
    energy === null ? "Calories not known" : amount("energy", energy) + " kcal",
    protein === null ? "protein not known" : display(protein) + " g protein",
  );
}
/** "Boiled egg" becomes "boiled egg" mid-sentence. "BBQ pork" stays. */
export function inSentence(name: string) {
  return /^\p{Lu}\p{Lu}/u.test(name)
    ? name
    : name.slice(0, 1).toLowerCase() + name.slice(1);
}

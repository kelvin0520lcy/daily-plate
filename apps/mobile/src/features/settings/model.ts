export const appearances = ["light", "dark", "system"] as const;
/** System follows the light or dark mode of the phone. */
export type Appearance = (typeof appearances)[number];

/** Kept on the phone and outside the diary, so every account looks the same. */
export interface AppearanceSetting {
  read(): Appearance;
  /** Changes the whole app at once. False when it could not be remembered. */
  choose(next: Appearance): boolean;
}

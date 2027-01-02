import { readDecimal } from "@diary/core";
import { shortName } from "../catalogue/model";
import type { Draft, Input } from "./draft";

export const sizes = { small: 0.75, normal: 1, large: 1.25 } as const;
export const riceShares = { none: 0, half: 0.5, all: 1, extra: 1.5 } as const;
/** What someone remembers of a portion. */
export type Remembered = {
  size: keyof typeof sizes;
  rice: keyof typeof riceShares;
};

// Rice served beside other food. Fried rice and "Chicken rice" are whole
// dishes, and rice noodles or cakes are something else.
const plainRice =
  /^(?:(?:cooked|steamed|plain|white|brown|jasmine|basmati|fragrant|japanese|short-grain|sushi|coconut) )*rice$|^nasi putih$|^白?米?饭$/i;
const isRice = ({ name, source }: Input) =>
  plainRice.test(
    shortName({ name, source } as Parameters<typeof shortName>[0]),
  );

/** Where the rice of a dish is, when it can be counted on its own. */
export function riceIn(inputs: Input[]) {
  return inputs.length > 1 ? inputs.findIndex(isRice) : -1;
}

/** The foods of a dish at the size and share of rice someone remembers. */
export function fromMemory(
  { inputs: served }: Pick<Draft, "inputs">,
  { size, rice }: Remembered,
): Pick<Draft, "inputs" | "originalNames"> {
  const at = riceIn(served);
  const inputs = served.flatMap((input, i) => {
    const share = sizes[size] * (i === at ? riceShares[rice] : 1);
    if (!share) return [];
    if (share === 1) return [input];
    const grams = readDecimal(input.amount) * share;
    // Whole grams are plenty for a guess, but a pinch must not become nothing.
    const rounded =
      grams < 10
        ? Math.max(0.1, Math.round(grams * 10) / 10)
        : Math.round(grams);
    return [{ ...input, amount: String(rounded) }];
  });
  // Rice left behind takes nothing from the name of the dish.
  return { inputs, originalNames: inputs.map(({ name }) => name.trim()) };
}

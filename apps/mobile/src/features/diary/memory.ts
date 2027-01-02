import { readDecimal } from "@diary/core";
import { type Piece, pieceOf, shortName } from "../catalogue/model";
import { type Draft, foodInput, type Input, inputFood } from "./draft";

export const sizes = { small: 0.75, normal: 1, large: 1.25 } as const;
export const riceShares = { none: 0, half: 0.5, all: 1, extra: 1.5 } as const;
/** What someone remembers of a portion. */
export type Remembered = {
  size: keyof typeof sizes;
  rice: keyof typeof riceShares;
  /** For a food that is counted. Missing until it is answered. */
  count?: number;
  /** The dish was picked from meals logged before. */
  before?: boolean;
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

/** One piece, for a single food that people count. */
export function pieceIn(inputs: Input[]): Piece | undefined {
  const food = inputs.length === 1 ? inputFood(inputs[0]!) : undefined;
  return food && pieceOf(food);
}

/**
 * A meal measured from its normal portion, so that a large one or one without
 * rice never becomes the normal portion of the next.
 */
export function remembering(
  draft: Draft,
  before: boolean,
): { draft: Draft; start: Remembered } {
  const kept = typeof draft.memory === "object" && draft.memory.served;
  const served = kept
    ? kept
    : draft.inputs.flatMap((input) => inputFood(input) ?? []);
  const inputs = served.map(foodInput);
  const piece = pieceIn(inputs);
  const last = readDecimal(draft.inputs[0]?.amount ?? "");
  const count = !piece
    ? undefined
    : before
      ? Math.max(0.5, Math.round((last / piece.grams) * 2) / 2)
      : piece.several
        ? undefined
        : 1;
  const start: Remembered = { size: "normal", rice: "all", count };
  return {
    draft: {
      ...draft,
      ...fromMemory({ inputs }, start),
      memory: served.length ? { served } : true,
    },
    start,
  };
}
/** The foods of the normal portion behind a meal from memory. */
export const servedIn = ({
  memory,
  inputs,
}: Pick<Draft, "memory" | "inputs">) =>
  typeof memory === "object" ? memory.served.map(foodInput) : inputs;

/** The foods of a dish at the size and share of rice someone remembers. */
export function fromMemory(
  { inputs: served }: Pick<Draft, "inputs">,
  { size, rice, count }: Remembered,
): Pick<Draft, "inputs" | "originalNames"> {
  const piece = pieceIn(served);
  if (piece) {
    const grams = Math.round(piece.grams * (count ?? 1) * 10) / 10;
    const inputs = [{ ...served[0]!, amount: String(grams) }];
    return { inputs, originalNames: [served[0]!.name.trim()] };
  }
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

import type { IconsQuery } from "@any-bingo/contract/ports/icons.ts";

export type IconCandidate = { readonly index: number };

/** @example candidatesOf([{ label: "Cat" }, { label: "Dog" }]) // => [{ index: 0 }, { index: 1 }] */
export const candidatesOf = (items: IconsQuery["items"]): IconCandidate[] =>
  items.map((_, index) => ({ index }));

/** @example pickRandomReplacement([{ index: 0 }, { index: 2 }], 1, () => 0.9) // => 3 */
export const pickRandomReplacement = (
  candidates: readonly IconCandidate[],
  currentValue: number,
  random: () => number,
): number | undefined => {
  const others = candidates.filter(({ index }) => index + 1 !== currentValue);
  const pool = others.length > 0 ? others : candidates;
  const picked = pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))];
  return picked === undefined ? undefined : picked.index + 1;
};

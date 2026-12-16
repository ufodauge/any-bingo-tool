import type { IconsQuery } from "@any-bingo/contract/ports/icons.ts";

export type IconMatch = { readonly index: number };

/** @example matchingIcons([{ label: "Cat" }, { label: "Dog" }], " ca ") // => [{ index: 0 }] */
export const matchingIcons = (items: IconsQuery["items"], query: string): IconMatch[] => {
  const needle = query.trim().toLowerCase();
  return items.flatMap(({ label }, index) =>
    label.toLowerCase().includes(needle) ? [{ index }] : [],
  );
};

/** @example pickRandomReplacement([{ index: 0 }, { index: 2 }], 1, () => 0.9) // => 3 */
export const pickRandomReplacement = (
  matches: readonly IconMatch[],
  currentValue: number,
  random: () => number,
): number | undefined => {
  const others = matches.filter(({ index }) => index + 1 !== currentValue);
  const pool = others.length > 0 ? others : matches;
  const picked = pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))];
  return picked === undefined ? undefined : picked.index + 1;
};

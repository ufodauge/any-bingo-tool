import type { IconItem } from "#/core/plugin/context.ts";

export const iconNameOf = (item: IconItem): string => item.label ?? item.id;

/** @example matchingIcons([{ id: "a", url: "", label: "Cat" }], " ca ") // => [{ index: 0, item: { id: "a", url: "", label: "Cat" } }] */
export const matchingIcons = (
  items: readonly IconItem[],
  query: string,
): { index: number; item: IconItem }[] => {
  const needle = query.trim().toLowerCase();
  return items
    .map((item, index) => ({ index, item }))
    .filter(({ item }) => iconNameOf(item).toLowerCase().includes(needle));
};

/** @example pickRandomReplacement([{ index: 0 }, { index: 2 }], 1, () => 0.9) // => 3 */
export const pickRandomReplacement = (
  matches: readonly { index: number }[],
  currentValue: number,
  random: () => number = Math.random,
): number | undefined => {
  const others = matches.filter(({ index }) => index + 1 !== currentValue);
  const pool = others.length > 0 ? others : matches;
  const picked = pool[Math.floor(random() * pool.length)];
  return picked === undefined ? undefined : picked.index + 1;
};

import type { IconItem } from "../../core/plugin/context";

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

import type { KeptTags } from "#/state.ts";

export const isCarried = (kept: KeptTags, tag: number): boolean => !kept.includes(tag);

/**
 * @example
 * withCarried([3, 24], 12, false) // => [3, 12, 24]
 * withCarried([3, 24], 3, true) // => [24]
 * withCarried([], 3, true) // => []
 */
export const withCarried = (kept: KeptTags, tag: number, carried: boolean): KeptTags => {
  const others = kept.filter((keptTag) => keptTag !== tag);
  return carried ? others : [...others, tag].toSorted((a, b) => a - b);
};

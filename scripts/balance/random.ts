import { SplitMix64 } from "@any-bingo/contract/util/random.ts";

/**
 * @example mixSeed(1, 2) === mixSeed(1, 2) // => true
 * @example mixSeed(1, 2) === mixSeed(2, 1) // => false
 */
export const mixSeed = (...parts: readonly number[]): number =>
  parts.reduce(
    (hash, part) => (Math.imul(hash ^ (part | 0), 0x45d9f3b) ^ (hash >>> 15)) >>> 0,
    0x811c9dc5,
  );

export const streamOf = (...parts: readonly number[]): SplitMix64 =>
  new SplitMix64(mixSeed(...parts));

export const chance = (rng: SplitMix64, probability: number): boolean => rng.next() < probability;

export const pickOne = <T>(items: readonly T[], rng: SplitMix64): T =>
  items[Math.min(items.length - 1, rng.nextInt(0, items.length))]!;

export const rangeOf = (length: number): number[] =>
  Array.from({ length: Math.max(0, length) }, (_, i) => i);

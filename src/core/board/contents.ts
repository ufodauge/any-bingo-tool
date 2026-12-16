import {
  shuffleArrayWith,
  SplitMix64,
  weightedSampleWithoutReplacementWith,
  weightedSampleWithReplacementWith,
  type Weighted,
} from "@any-bingo/contract/util/random.ts";

import { rngForBoard } from "#/core/plugin/layout.ts";

type IconWeight = {
  readonly pathImage: string;
  readonly enabled: boolean;
  readonly required: boolean;
  readonly weight: number;
};

export type DrawContentsInput = {
  iconConfigs: readonly IconWeight[];
  boardCount: number;
  seed: number;
  boardSeeds: readonly number[] | undefined;
  contentSlots: readonly number[];
  allowSameElementOccurrence: boolean;
};

const toWeighted = (configs: readonly IconWeight[]): Weighted<string>[] =>
  configs.map((config) => ({ value: config.pathImage, weight: config.weight }));

const pickRequired = (
  required: readonly IconWeight[],
  slots: number,
  allowSameElementOccurrence: boolean,
  rng: SplitMix64,
): string[] =>
  allowSameElementOccurrence
    ? required.map((config) => config.pathImage).slice(0, slots)
    : weightedSampleWithoutReplacementWith(
        toWeighted(required),
        Math.min(required.length, slots),
        rng,
      );

const pickOptional = (
  optional: readonly IconWeight[],
  count: number,
  allowSameElementOccurrence: boolean,
  rng: SplitMix64,
): string[] =>
  allowSameElementOccurrence
    ? weightedSampleWithReplacementWith(toWeighted(optional), count, rng)
    : weightedSampleWithoutReplacementWith(toWeighted(optional), count, rng);

const pickFiller = (enabled: readonly IconWeight[], shortfall: number, rng: SplitMix64): string[] =>
  shortfall > 0 ? weightedSampleWithReplacementWith(toWeighted(enabled), shortfall, rng) : [];

export const drawContents = ({
  iconConfigs,
  boardCount,
  seed,
  boardSeeds,
  contentSlots,
  allowSameElementOccurrence,
}: DrawContentsInput): string[][] => {
  const sharedRng = new SplitMix64(seed);
  const enabledConfigs = iconConfigs.filter((config) => config.enabled);
  const requiredConfigs = enabledConfigs.filter((config) => config.required);
  const optionalConfigs = enabledConfigs.filter((config) => !config.required);

  return Array.from({ length: boardCount }, (_, boardIndex) => {
    const slots = contentSlots[boardIndex] ?? 0;
    const rng = rngForBoard(sharedRng, boardSeeds, boardIndex);

    const requiredPicks = pickRequired(requiredConfigs, slots, allowSameElementOccurrence, rng);
    const remainingCount = Math.max(slots - requiredPicks.length, 0);
    const optionalPicks = pickOptional(
      optionalConfigs,
      remainingCount,
      allowSameElementOccurrence,
      rng,
    );
    const fillerPicks = pickFiller(enabledConfigs, remainingCount - optionalPicks.length, rng);

    return shuffleArrayWith([...requiredPicks, ...optionalPicks, ...fillerPicks], rng);
  });
};

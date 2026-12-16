import { buildTopology, type Topology } from "@any-bingo/contract/topology/topology.ts";
import { SplitMix64 } from "@any-bingo/contract/util/random.ts";

import type { LayoutProvider, LayoutResult } from "#/core/plugin/definePlugin.ts";

export type ComputeLayoutsInput<O> = {
  layout: LayoutProvider<O>;
  options: O;
  size: number;
  boardCount: number;
  seed: number;
  boardSeeds: readonly number[] | undefined;
};

export const rngForBoard = (
  sharedRng: SplitMix64,
  boardSeeds: readonly number[] | undefined,
  boardIndex: number,
): SplitMix64 => (boardSeeds === undefined ? sharedRng : new SplitMix64(boardSeeds[boardIndex]!));

export const computeLayouts = <O>({
  layout,
  options,
  size,
  boardCount,
  seed,
  boardSeeds,
}: ComputeLayoutsInput<O>): LayoutResult[] => {
  const sharedRng = new SplitMix64(seed);
  return Array.from({ length: boardCount }, (_, boardIndex) =>
    layout.compute({
      options,
      size,
      boardIndex,
      rng: rngForBoard(sharedRng, boardSeeds, boardIndex),
    }),
  );
};

export const topologyOf = ({ lattice, present, rects }: LayoutResult): Topology =>
  buildTopology(lattice, present, rects);

import { elementsEqual } from "@any-bingo/contract/util/equal.ts";
import { randomSeedNumber } from "@any-bingo/contract/util/random.ts";
import { atom, useAtomValue, useSetAtom } from "jotai";
import { selectAtom } from "jotai/utils";

import { deriveBoardSeeds } from "#/core/state/status.ts";
import { queryParamsAtom } from "#/features/store/queryParams.ts";
import { BOARD_COUNT_MAX, type SeedScope } from "#/features/store/schemas.ts";

const boundSeedNumber = (value: number) => Math.max(value, 0);

export const getRandomSeedNumber = () => boundSeedNumber(randomSeedNumber());

export const seedNumberAtom = atom((get) => get(queryParamsAtom).core.seed);

export const seedScopeAtom = atom(
  (get) => get(queryParamsAtom).core.seedScope,
  (get, set, scope: SeedScope) => {
    const status = structuredClone(get(queryParamsAtom));
    status.core.seedScope = scope;
    status.core.extraBoardSeeds = Array.from(
      { length: BOARD_COUNT_MAX - 1 },
      (_, i) => status.core.extraBoardSeeds[i] ?? getRandomSeedNumber(),
    );
    set(queryParamsAtom, status);
  },
);

export const keepRoundOnReseedAtom = atom(
  (get) => get(queryParamsAtom).core.keepRoundOnReseed,
  (get, set, keep: boolean) => {
    const status = structuredClone(get(queryParamsAtom));
    status.core.keepRoundOnReseed = keep;
    set(queryParamsAtom, status);
  },
);

const boardSeedsSourceAtom = atom((get) => deriveBoardSeeds(get(queryParamsAtom).core));

export const boardSeedsAtom = selectAtom(
  boardSeedsSourceAtom,
  (seeds) => seeds,
  (a, b) => a === b || (!!a && !!b && elementsEqual(a, b)),
);

export const setBoardSeedAtom = atom(
  null,
  (get, set, { boardIndex, seed }: { boardIndex: number; seed: number }) => {
    const status = structuredClone(get(queryParamsAtom));
    const bounded = boundSeedNumber(seed);
    if (boardIndex === 0) {
      status.core.seed = bounded;
    } else {
      status.core.extraBoardSeeds = Array.from(
        { length: Math.max(status.core.extraBoardSeeds.length, boardIndex) },
        (_, i) =>
          i === boardIndex - 1
            ? bounded
            : (status.core.extraBoardSeeds[i] ?? getRandomSeedNumber()),
      );
    }
    set(queryParamsAtom, status);
  },
);

export const useSeedValue = (boardIndex: number) => {
  const seed = useAtomValue(seedNumberAtom);
  const boardSeeds = useAtomValue(boardSeedsAtom);
  return boardSeeds?.[boardIndex] ?? seed;
};

export const useSetSeed = () => useSetAtom(setBoardSeedAtom);

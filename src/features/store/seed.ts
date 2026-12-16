import { deriveBoardSeeds } from "@any-bingo/engine/status.ts";
import { atom, useAtomValue, useSetAtom } from "jotai";

import { gameStatusAtom } from "#/app/status.ts";
import { withBoardSeed } from "#/app/statusEdits.ts";

export const seedNumberAtom = atom((get) => get(gameStatusAtom).core.seed);

export const seedScopeAtom = atom((get) => get(gameStatusAtom).core.seedScope);

export const keepRoundOnReseedAtom = atom(
  (get) => get(gameStatusAtom).core.keepRoundOnReseed,
  (get, set, keep: boolean) => {
    const status = get(gameStatusAtom);
    set(gameStatusAtom, { ...status, core: { ...status.core, keepRoundOnReseed: keep } });
  },
);

export const allowSameElementOccurrenceAtom = atom(
  (get) => get(gameStatusAtom).core.allowSameElementOccurrence,
  (get, set, allow: boolean) => {
    const status = get(gameStatusAtom);
    set(gameStatusAtom, { ...status, core: { ...status.core, allowSameElementOccurrence: allow } });
  },
);

export const boardSeedsAtom = atom((get) => deriveBoardSeeds(get(gameStatusAtom).core));

export const setBoardSeedAtom = atom(
  null,
  (get, set, { boardIndex, seed }: { boardIndex: number; seed: number }) => {
    set(gameStatusAtom, withBoardSeed(get(gameStatusAtom), boardIndex, seed));
  },
);

export const useSeedValue = (boardIndex: number) => {
  const seed = useAtomValue(seedNumberAtom);
  const boardSeeds = useAtomValue(boardSeedsAtom);
  return boardSeeds[boardIndex] ?? seed;
};

export const useSetSeed = () => useSetAtom(setBoardSeedAtom);

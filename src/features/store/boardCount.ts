import type { BoardCount } from "@any-bingo/engine/status.ts";
import { atom, useAtomValue, useSetAtom } from "jotai";

import { gameStatusAtom } from "#/app/status.ts";
import { withBoardCount } from "#/app/statusEdits.ts";

export const boardCountAtom = atom(
  (get) => get(gameStatusAtom).core.boardCount,
  (get, set, count: BoardCount) => {
    set(gameStatusAtom, withBoardCount(get(gameStatusAtom), count));
  },
);

export const useBoardCount = () => useAtomValue(boardCountAtom);
export const useSetBoardCount = () => useSetAtom(boardCountAtom);

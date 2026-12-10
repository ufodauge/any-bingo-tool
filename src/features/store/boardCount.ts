import { atom, useAtomValue, useSetAtom } from "jotai";

import { queryParamsAtom } from "./queryParams";
import type { BoardCount } from "./schemas";

export const boardCountAtom = atom(
  (get) => get(queryParamsAtom).core.boardCount,
  (get, set, count: BoardCount) => {
    const status = structuredClone(get(queryParamsAtom));
    status.core.boardCount = count;
    set(queryParamsAtom, status);
  },
);

export const useBoardCount = () => useAtomValue(boardCountAtom);
export const useSetBoardCount = () => useSetAtom(boardCountAtom);

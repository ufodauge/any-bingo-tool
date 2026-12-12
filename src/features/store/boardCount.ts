import { atom, useAtomValue, useSetAtom } from "jotai";

import { queryParamsAtom } from "#/features/store/queryParams.ts";
import type { BoardCount } from "#/features/store/schemas.ts";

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

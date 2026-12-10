// core が持つ状態 (CoreStatus) のうち、描画側が読み書きするもの
import { atom } from "jotai";

import { gameStatusAtom } from "./gameStatus";
import type { BoardSize } from "./status";

export const boardSizeAtom = atom(
  (get) => get(gameStatusAtom).core.boardSize,
  (get, set, size: BoardSize) => {
    const status = structuredClone(get(gameStatusAtom));
    status.core.boardSize = size;
    set(gameStatusAtom, status);
  },
);

export const allowSameElementOccurrenceAtom = atom(
  (get) => get(gameStatusAtom).core.allowSameElementOccurrence,
  (get, set, allow: boolean) => {
    const status = structuredClone(get(gameStatusAtom));
    status.core.allowSameElementOccurrence = allow;
    set(gameStatusAtom, status);
  },
);

/** マーカーの色 (#rrggbb)。状態の値 1.. が palette[値 - 1] を指す */
export const paletteAtom = atom((get) => get(gameStatusAtom).core.palette);

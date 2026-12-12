import { atom } from "jotai";
import { atomWithStorage } from "jotai/utils";

import { clamp } from "#/core/util/number.ts";

export const MIN_BOARD_SCALE = 30;
export const MAX_BOARD_SCALE = 100;

const rawBoardScaleAtom = atomWithStorage<number>("board:scale", MAX_BOARD_SCALE, undefined, {
  getOnInit: true,
});

const clampScale = (value: number) => clamp(value, { min: MIN_BOARD_SCALE, max: MAX_BOARD_SCALE });

export const boardScaleAtom = atom(
  (get) => clampScale(get(rawBoardScaleAtom)),
  (_get, set, value: number) => {
    set(rawBoardScaleAtom, clampScale(value));
  },
);

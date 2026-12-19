import { struct, uint, type Infer } from "@any-bingo/contract/codec/codec.ts";
import { BOARD_COUNT_MAX, PIECE_ICON_MAX } from "@any-bingo/contract/limits.ts";

import { SAME_ICON_ROUNDS_MAX, SAME_ICON_ROUNDS_MIN } from "#/effects.ts";
import type { ShapesState } from "#/state.ts";

export const sameIconCodec = struct({
  boardIndex: uint({ max: BOARD_COUNT_MAX - 1 }),
  icon: uint({ max: PIECE_ICON_MAX }),
  roundsLeft: uint({ min: SAME_ICON_ROUNDS_MIN, max: SAME_ICON_ROUNDS_MAX }),
});

export type SameIcon = Infer<typeof sameIconCodec>;

export const withSameIconStarted = (
  state: ShapesState,
  boardIndex: number,
  icon: number,
): ShapesState => ({
  ...state,
  sameIcons: [
    ...state.sameIcons.filter((entry) => entry.boardIndex !== boardIndex),
    { boardIndex, icon, roundsLeft: state.effectSetup.sameIconRounds },
  ],
});

/**
 * @example withSameIconsAged([{ boardIndex: 1, icon: 4, roundsLeft: 2 }]) // => [{ boardIndex: 1, icon: 4, roundsLeft: 1 }]
 * @example withSameIconsAged([{ boardIndex: 1, icon: 4, roundsLeft: 1 }]) // => []
 */
export const withSameIconsAged = (sameIcons: readonly SameIcon[]): SameIcon[] =>
  sameIcons
    .filter(({ roundsLeft }) => roundsLeft > 1)
    .map((entry) => ({ ...entry, roundsLeft: entry.roundsLeft - 1 }));

export const sameIconOn = (state: ShapesState, boardIndex: number): SameIcon | undefined =>
  state.sameIcons.find((entry) => entry.boardIndex === boardIndex);

export const shownSameIconOf = (
  state: ShapesState,
  boardIndex: number,
  iconCount: number,
): number | undefined => {
  const icon = sameIconOn(state, boardIndex)?.icon;
  return icon !== undefined && icon < iconCount ? icon : undefined;
};

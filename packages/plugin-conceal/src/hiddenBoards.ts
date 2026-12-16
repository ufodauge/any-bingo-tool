import { uint } from "@any-bingo/contract/codec/codec.ts";
import { BOARD_COUNT_MAX } from "@any-bingo/contract/limits.ts";

export type HiddenBoardBits = number;

const HIDDEN_BITS_MAX = (1 << BOARD_COUNT_MAX) - 1;

export const hiddenBoardBitsCodec = uint({ max: HIDDEN_BITS_MAX });

const bitOf = (boardIndex: number): HiddenBoardBits => 1 << boardIndex;

/** @example isBoardHidden(0b10, 1) // => true */
export const isBoardHidden = (bits: HiddenBoardBits, boardIndex: number): boolean =>
  (bits & bitOf(boardIndex)) !== 0;

/** @example withBoardHidden(0b01, 1, true) // => 3 */
export const withBoardHidden = (
  bits: HiddenBoardBits,
  boardIndex: number,
  hidden: boolean,
): HiddenBoardBits => (hidden ? bits | bitOf(boardIndex) : bits & ~bitOf(boardIndex));

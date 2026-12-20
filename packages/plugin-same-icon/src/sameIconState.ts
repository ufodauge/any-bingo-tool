import { list, merge, struct, uint, type Infer } from "@any-bingo/contract/codec/codec.ts";
import { BOARD_COUNT_MAX, MARK_CELLS_MAX } from "@any-bingo/contract/limits.ts";
import type { BoardScope, SharedStateDecl } from "@any-bingo/contract/state.ts";
import { hasIconCell, iconCellsCodec, type IconCells } from "@any-bingo/rule-kit/iconCells.ts";

const DRAWS_MODULUS = 0x10000;

const sameBoardCodec = merge(
  struct({ boardIndex: uint({ max: BOARD_COUNT_MAX - 1 }) }),
  iconCellsCodec,
);

export const sameIconStateCodec = struct({
  cells: uint({ min: 1, max: MARK_CELLS_MAX }),
  draws: uint({ max: DRAWS_MODULUS - 1 }),
  boards: list(sameBoardCodec, { max: BOARD_COUNT_MAX }),
});

export type SameIconState = Infer<typeof sameIconStateCodec>;

export const emptySameIconState = (): SameIconState => ({
  cells: MARK_CELLS_MAX,
  draws: 0,
  boards: [],
});

export const sameBoardOf = (state: SameIconState, boardIndex: number) =>
  state.boards.find((entry) => entry.boardIndex === boardIndex);

export const isBoardSame = (state: SameIconState, boardIndex: number): boolean =>
  sameBoardOf(state, boardIndex) !== undefined;

/**
 * @example withBoardUnsame({ cells: 4, draws: 1, boards: [{ boardIndex: 0, icon: 2, keys: [1] }] }, 0) // => { cells: 4, draws: 1, boards: [] }
 */
export const withBoardUnsame = (state: SameIconState, boardIndex: number): SameIconState => ({
  ...state,
  boards: state.boards.filter((entry) => entry.boardIndex !== boardIndex),
});

export const withBoardSame = (
  state: SameIconState,
  boardIndex: number,
  picked: IconCells,
): SameIconState => ({
  ...state,
  draws: (state.draws + 1) % DRAWS_MODULUS,
  boards: [...withBoardUnsame(state, boardIndex).boards, { boardIndex, ...picked }].toSorted(
    (a, b) => a.boardIndex - b.boardIndex,
  ),
});

export const shownSameIconAt = (
  state: SameIconState,
  boardIndex: number,
  key: number,
  iconCount: number,
): number | undefined => {
  const entry = sameBoardOf(state, boardIndex);
  return entry !== undefined && entry.icon < iconCount && hasIconCell(entry, key)
    ? entry.icon
    : undefined;
};

const resetBoards = (state: SameIconState, scope: BoardScope): SameIconState =>
  scope.kind === "all" ? { ...state, boards: [] } : withBoardUnsame(state, scope.index);

export const sameIconState: SharedStateDecl<SameIconState> = {
  codec: sameIconStateCodec,
  lifetime: "round",
  empty: emptySameIconState,
  reset: resetBoards,
};

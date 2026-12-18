import type { BoardFacts, BoardsQuery, TileContents } from "@any-bingo/contract/ports/board.ts";
import type { Placement } from "@any-bingo/contract/util/geometry.ts";

const unitRectsOf = (size: number): Placement[] =>
  Array.from({ length: size * size }, (_, i) => ({
    x: i % size,
    y: Math.floor(i / size),
    width: 1,
    height: 1,
  }));

export const gridBoardFacts = (size: number, seed = 1): BoardFacts => ({
  lattice: { width: size, height: size },
  present: new Uint8Array(size * size).fill(1),
  rects: unitRectsOf(size),
  seed,
});

export const gridBoards = ({
  size,
  count = 1,
  perBoardSeed = false,
  contents = "seeded",
}: {
  readonly size: number;
  readonly count?: number;
  readonly perBoardSeed?: boolean;
  readonly contents?: TileContents;
}): BoardsQuery => ({
  size,
  perBoardSeed,
  contents,
  boards: Array.from({ length: count }, (_, i) => gridBoardFacts(size, i + 1)),
});

export const boardsOfRects = (
  size: number,
  rectsPerBoard: readonly (readonly Placement[])[],
): BoardsQuery => ({
  size,
  perBoardSeed: false,
  contents: "seeded",
  boards: rectsPerBoard.map((rects, i) => ({
    lattice: { width: size, height: size },
    present: new Uint8Array(size * size).fill(1),
    rects: [...rects],
    seed: i + 1,
  })),
});

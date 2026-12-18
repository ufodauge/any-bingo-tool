import type { LayoutDecl, LayoutResult } from "@any-bingo/contract/layout.ts";
import type { BoardFacts, BoardsQuery, TileContents } from "@any-bingo/contract/ports/board.ts";
import { SplitMix64 } from "@any-bingo/contract/util/random.ts";

export type BoardLayoutInput<O> = {
  readonly layout: LayoutDecl<O>;
  readonly options: O;
  readonly size: number;
  readonly perBoardSeed: boolean;
  readonly contents: TileContents;
  readonly seeds: readonly number[];
};

const rngForBoard = (
  input: Pick<BoardLayoutInput<unknown>, "perBoardSeed" | "seeds">,
  sharedRng: SplitMix64,
  boardIndex: number,
): SplitMix64 => (input.perBoardSeed ? new SplitMix64(input.seeds[boardIndex] ?? 0) : sharedRng);

const seedOfBoard = (input: BoardLayoutInput<unknown>, boardIndex: number): number =>
  input.seeds[input.perBoardSeed ? boardIndex : 0] ?? 0;

export const computeBoardLayouts = <O>(input: BoardLayoutInput<O>): LayoutResult[] => {
  const sharedRng = new SplitMix64(input.seeds[0] ?? 0);
  return input.seeds.map((_, boardIndex) =>
    input.layout.compute({
      options: input.options,
      size: input.size,
      boardIndex,
      rng: rngForBoard(input, sharedRng, boardIndex),
    }),
  );
};

const factsOfLayout = (layout: LayoutResult, seed: number): BoardFacts => ({
  lattice: layout.lattice,
  present: layout.present,
  rects: [...layout.rects],
  seed,
});

export const boardsQueryOf = <O>(
  input: BoardLayoutInput<O>,
  layouts: readonly LayoutResult[],
): BoardsQuery => ({
  size: input.size,
  perBoardSeed: input.perBoardSeed,
  contents: input.contents,
  boards: layouts.map((layout, boardIndex) =>
    factsOfLayout(layout, seedOfBoard(input, boardIndex)),
  ),
});

export const computeBoardsQuery = <O>(input: BoardLayoutInput<O>): BoardsQuery =>
  boardsQueryOf(input, computeBoardLayouts(input));

export const contentSlotsOf = (layouts: readonly LayoutResult[]): number[] =>
  layouts.map((layout) => layout.contentSlots);

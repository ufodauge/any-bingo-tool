import { BOARD_COUNT_MAX } from "@any-bingo/contract/limits.ts";
import { randomSeedNumber } from "@any-bingo/contract/util/random.ts";
import * as vb from "valibot";

const DEFAULT_BOARD_SIZE = 7;

export const boardSizeSchema = vb.fallback(
  vb.pipe(vb.number(), vb.minValue(3), vb.maxValue(9)),
  DEFAULT_BOARD_SIZE,
);

const boardCountSchema = vb.fallback(
  vb.pipe(vb.number(), vb.minValue(1), vb.maxValue(BOARD_COUNT_MAX)),
  1,
);
export const isBoardCount = (value: unknown): value is BoardCount =>
  vb.safeParse(boardCountSchema, value).success;

export type BoardCount = 1 | 2;

const seedScopeSchema = vb.fallback(
  vb.union([vb.literal("shared"), vb.literal("per-board")]),
  "shared",
);

export type SeedScope = vb.InferOutput<typeof seedScopeSchema>;

export const boardSizes = [3, 4, 5, 6, 7, 8, 9];

export type CoreStatus = {
  seed: number;
  extraBoardSeeds: number[];
  boardSize: number;
  boardCount: BoardCount;
  seedScope: SeedScope;
  keepRoundOnReseed: boolean;
  allowSameElementOccurrence: boolean;
  palette: string[];
  layoutTag: number;
};

export type GameStatus = {
  core: CoreStatus;
  sections: Record<number, unknown>;
};

const DEFAULT_PALETTE = ["#fc5f5f", "#5661fb", "#befeee"];

export const createDefaultGameStatus = (layoutTag: number): GameStatus => ({
  core: {
    seed: randomSeedNumber(),
    extraBoardSeeds: [],
    boardSize: DEFAULT_BOARD_SIZE,
    boardCount: 1,
    seedScope: "shared",
    keepRoundOnReseed: false,
    allowSameElementOccurrence: false,
    palette: [...DEFAULT_PALETTE],
    layoutTag,
  },
  sections: {},
});

export const deriveBoardSeeds = ({
  seed,
  extraBoardSeeds,
  seedScope,
  boardCount,
}: {
  seed: number;
  extraBoardSeeds: readonly number[];
  seedScope: SeedScope;
  boardCount: number;
}): number[] | undefined => {
  if (seedScope === "shared") {
    return undefined;
  }
  return Array.from({ length: boardCount }, (_, i) =>
    i === 0 ? seed : (extraBoardSeeds[i - 1] ?? seed + i),
  );
};

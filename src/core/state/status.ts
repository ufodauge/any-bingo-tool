import * as vb from "valibot";

import { BOARD_COUNT_MAX, PLUGIN_TAG_MAX, PLUGIN_TAG_MIN } from "./limits.ts";

const DEFAULT_BOARD_SIZE = 7;

export const boardSizeSchema = vb.fallback(
  vb.pipe(vb.number(), vb.minValue(3), vb.maxValue(9)),
  DEFAULT_BOARD_SIZE,
);

export const allowSameElementOccurrenceSchema = vb.fallback(vb.boolean(), false);

export const boardCountSchema = vb.fallback(
  vb.pipe(vb.number(), vb.minValue(1), vb.maxValue(BOARD_COUNT_MAX)),
  1,
);
export const isBoardCount = (value: unknown): value is BoardCount =>
  vb.safeParse(boardCountSchema, value).success;

export type BoardCount = 1 | 2;

export const seedScopeSchema = vb.fallback(
  vb.union([vb.literal("shared"), vb.literal("per-board")]),
  "shared",
);

export type SeedScope = vb.InferOutput<typeof seedScopeSchema>;

export const boardSizes = [3, 4, 5, 6, 7, 8, 9];

export type BoardSize = vb.InferOutput<typeof boardSizeSchema>;

export const randomHexColor = () => {
  const hex = Math.floor(Math.random() * 0x1000000).toString(16);
  return `#${hex.padStart(6, "0")}`;
};

const randomSeed = (): number => Math.trunc(Math.random() * 1000000);

export const coreStatusSchema = vb.object({
  seed: vb.fallback(vb.number(), randomSeed),
  extraBoardSeeds: vb.fallback(vb.array(vb.number()), () => []),
  boardSize: boardSizeSchema,
  boardCount: vb.fallback(vb.union([vb.literal(1), vb.literal(2)]), 1),
  seedScope: seedScopeSchema,
  keepRoundOnReseed: vb.fallback(vb.boolean(), false),
  allowSameElementOccurrence: allowSameElementOccurrenceSchema,
  palette: vb.array(vb.fallback(vb.string(), randomHexColor)),
  layoutTag: vb.pipe(
    vb.number(),
    vb.safeInteger(),
    vb.minValue(PLUGIN_TAG_MIN),
    vb.maxValue(PLUGIN_TAG_MAX),
  ),
});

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

export const DEFAULT_PALETTE = ["#fc5f5f", "#5661fb", "#befeee"];

export const createDefaultGameStatus = (layoutTag: number): GameStatus => ({
  core: {
    seed: randomSeed(),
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

import { BOARD_COUNT_MAX } from "@any-bingo/contract/limits.ts";
import type { AnyPluginDefinition } from "@any-bingo/contract/plugin.ts";
import type { TileContents } from "@any-bingo/contract/ports/board.ts";
import { NO_TEAM, type TeamNumber } from "@any-bingo/contract/ports/teams.ts";
import { randomSeedNumber } from "@any-bingo/contract/util/random.ts";

import { remapPaletteSections, shiftPaletteNumbersAfterRemoving } from "#/transitions.ts";

export const DEFAULT_BOARD_SIZE = 7;

export const NO_RULE_TAG = 0;

export const boardSizes = [3, 4, 5, 6, 7, 8, 9];

export type BoardCount = 1 | 2;

export type SeedScope = "shared" | "per-board";

export type PaletteEntry = { readonly color: string; readonly owner: TeamNumber };

export type CoreStatus = {
  seed: number;
  extraBoardSeeds: number[];
  boardSize: number;
  boardCount: BoardCount;
  seedScope: SeedScope;
  keepRoundOnReseed: boolean;
  allowSameElementOccurrence: boolean;
  contents: TileContents;
  palette: PaletteEntry[];
  layoutTag: number;
  ruleTag: number;
  keptTags: number[];
};

export type GameStatus = {
  core: CoreStatus;
  sections: Record<number, unknown>;
};

export const isBoardCount = (value: unknown): value is BoardCount =>
  Number.isInteger(value) && (value as number) >= 1 && (value as number) <= BOARD_COUNT_MAX;

export const DEFAULT_PALETTE: readonly PaletteEntry[] = [
  { color: "#fc5f5f", owner: 1 },
  { color: "#5661fb", owner: 2 },
  { color: "#befeee", owner: NO_TEAM },
];

export const createDefaultGameStatus = (layoutTag: number): GameStatus => ({
  core: {
    seed: randomSeedNumber(),
    extraBoardSeeds: [],
    boardSize: DEFAULT_BOARD_SIZE,
    boardCount: 1,
    seedScope: "shared",
    keepRoundOnReseed: false,
    allowSameElementOccurrence: false,
    contents: "seeded",
    palette: DEFAULT_PALETTE.map((entry) => ({ ...entry })),
    layoutTag,
    ruleTag: NO_RULE_TAG,
    keptTags: [],
  },
  sections: {},
});

export const deriveBoardSeeds = ({
  seed,
  extraBoardSeeds,
  seedScope,
  boardCount,
}: Pick<CoreStatus, "seed" | "extraBoardSeeds" | "seedScope" | "boardCount">): number[] =>
  seedScope === "shared"
    ? Array.from({ length: boardCount }, () => seed)
    : Array.from({ length: boardCount }, (_, i) =>
        i === 0 ? seed : (extraBoardSeeds[i - 1] ?? seed + i),
      );

export const removePaletteColor = (
  status: GameStatus,
  index: number,
  plugins: readonly AnyPluginDefinition[],
): GameStatus => ({
  core: { ...status.core, palette: status.core.palette.toSpliced(index, 1) },
  sections: {
    ...remapPaletteSections(status.sections, shiftPaletteNumbersAfterRemoving(index), plugins),
  },
});

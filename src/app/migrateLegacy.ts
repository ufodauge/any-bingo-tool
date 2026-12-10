import { computeLayouts } from "../core/plugin/layout.ts";
import type { LegacyGameStatus } from "../core/state/legacy/schema.ts";
import { deriveBoardSeeds, type BoardCount, type GameStatus } from "../core/state/status.ts";
import { concealDef } from "../plugins/conceal/def.ts";
import { customPointsDef } from "../plugins/custom-points/def.ts";
import { fillDef } from "../plugins/fill/def.ts";
import { layoutGridDef } from "../plugins/layout-grid/def.ts";
import { layoutRandomRectsDef } from "../plugins/layout-random-rects/def.ts";
import { scoreDef } from "../plugins/score/def.ts";

const marksMatchBoards = ({ mode, marks }: LegacyGameStatus): boolean =>
  marks.length === mode.boardCount &&
  marks.every((row) => row.length === mode.boardSize * mode.boardSize);

const rowWithValuesAt = (length: number, valueAt: ReadonlyMap<number, number>): number[] =>
  Array.from({ length }, (_, index) => valueAt.get(index) ?? 0);

const migrateRandomMarks = (legacy: LegacyGameStatus): number[][] => {
  const { mode, marks } = legacy;
  const layouts = computeLayouts({
    layout: layoutRandomRectsDef.layout!,
    options: { squareOnly: mode.cellSize === "random-square" },
    size: mode.boardSize,
    boardCount: mode.boardCount,
    seed: legacy.seed,
    boardSeeds: deriveBoardSeeds({
      seed: legacy.seed,
      extraBoardSeeds: legacy.extraBoardSeeds,
      seedScope: mode.seedScope,
      boardCount: mode.boardCount,
    }),
  });
  return layouts.map(({ rects }, boardIndex) =>
    rowWithValuesAt(
      mode.boardSize * mode.boardSize,
      new Map(
        rects.map(({ x, y }, tileIndex) => [
          x + y * mode.boardSize,
          marks[boardIndex]![tileIndex] ?? 0,
        ]),
      ),
    ),
  );
};

const migrateMarks = (legacy: LegacyGameStatus): number[][] => {
  if (!marksMatchBoards(legacy)) return [];
  return legacy.mode.cellSize === "normal"
    ? legacy.marks.map((row) => [...row])
    : migrateRandomMarks(legacy);
};

export const migrateLegacy = (legacy: LegacyGameStatus): GameStatus => {
  const { mode, color } = legacy;
  const normal = mode.cellSize === "normal";
  return {
    core: {
      seed: legacy.seed,
      extraBoardSeeds: legacy.extraBoardSeeds,
      boardSize: mode.boardSize,
      boardCount: mode.boardCount as BoardCount,
      seedScope: mode.seedScope,
      keepRoundOnReseed: mode.keepMarksOnSeedChange,
      allowSameElementOccurrence: mode.allowSameElementOccurrence,
      palette: color.colors,
      layoutTag: normal ? layoutGridDef.tag! : layoutRandomRectsDef.tag!,
    },
    sections: {
      [layoutRandomRectsDef.tag!]: { squareOnly: mode.cellSize !== "random" },
      [fillDef.tag!]: migrateMarks(legacy),
      [concealDef.tag!]: color.default.hiddenBoardBits,
      [scoreDef.tag!]: mode.pointsCalculate,
      [customPointsDef.tag!]: legacy.customPoints,
    },
  };
};

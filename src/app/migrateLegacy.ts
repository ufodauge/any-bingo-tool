// 旧形式 (v1〜v3・JSON) の GameStatus を v4 の GameStatus へ変換する
//
// 旧フィールドの行き先: seed/mode/color.colors は core、marks は fill、hiddenBoardBits は conceal、
// pointsCalculate は score、customPoints は custom-points、cellSize は layout-grid / layout-random-rects。
// どのプラグインがどの状態を持つかを知っているので、core ではなく app 層に置く。
// node から直接読み込まれる (scripts/game-status-binary) ので import には拡張子を付ける
import { computeLayouts } from "../core/plugin/layout.ts";
import type { LegacyGameStatus } from "../core/state/legacy/schema.ts";
import { deriveBoardSeeds, type BoardCount, type GameStatus } from "../core/state/status.ts";
import { concealDef } from "../plugins/conceal/def.ts";
import { customPointsDef } from "../plugins/custom-points/def.ts";
import { fillDef } from "../plugins/fill/def.ts";
import { layoutGridDef } from "../plugins/layout-grid/def.ts";
import { layoutRandomRectsDef } from "../plugins/layout-random-rects/def.ts";
import { scoreDef } from "../plugins/score/def.ts";

/**
 * 旧 marks (ボード × セルの並び順) を、タイルの anchor をキーにした行 (ボード × W*H) へ移す。
 *
 * 旧アプリは marks の本数がボード数と違う、または行の長さが size² でないと、
 * marks 全体を「全て未塗り」として扱っていた。同じ見た目で開くため、それも再現する
 */
const migrateMarks = (legacy: LegacyGameStatus): number[][] => {
  const { mode, marks } = legacy;
  const cells = mode.boardSize * mode.boardSize;
  if (marks.length !== mode.boardCount || marks.some((row) => row.length !== cells)) {
    return [];
  }
  if (mode.cellSize === "normal") {
    // セル i = 単位マス i (ラスタ順)
    return marks.map((row) => [...row]);
  }

  // random 系は添字が generateRandomRects の返した順なので、同じシードで配置を計算し直し、
  // i 番目の矩形の anchor (x + y * size) へ移す。配置の外 (i >= 矩形の数) の値は旧アプリでも使われていない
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
  return layouts.map(({ rects }, boardIndex) => {
    const row = Array.from<number>({ length: cells }).fill(0);
    rects.forEach(({ x, y }, i) => {
      row[x + y * mode.boardSize] = marks[boardIndex]![i] ?? 0;
    });
    return row;
  });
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

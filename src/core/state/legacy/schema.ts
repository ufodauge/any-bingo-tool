// v1〜v3 と JSON 形式 (`?game-status=`) の旧 GameStatus。v4 より前の形をそのまま残し、
// 読み込んだあと app 層の migrateLegacy が新しい GameStatus へ変換する。
// 旧形式への書き込みは新しく増やさないので、この型は変えない
// node から直接読み込まれる (scripts/game-status-binary) ので import には拡張子を付ける
import * as vb from "valibot";

import {
  BOARD_COUNT_MAX,
  COLORS_MAX,
  CUSTOM_POINTS_COUNT_MAX,
  CUSTOM_POINT_MAX,
  MARK_CELLS_MAX,
} from "#/core/state/limits.ts";
import {
  allowSameElementOccurrenceSchema,
  boardCountSchema,
  boardSizeSchema,
  seedScopeSchema,
} from "#/core/state/status.ts";
import { randomHexColor } from "#/core/util/random.ts";

const pointsCalculateModeSchema = vb.fallback(
  vb.union([vb.literal("count"), vb.literal("size")]),
  "count",
);

const cellSizeModeSchema = vb.fallback(
  vb.union([vb.literal("normal"), vb.literal("random-square"), vb.literal("random")]),
  "normal",
);

export const legacyGameStatusSchema = vb.object({
  seed: vb.fallback(vb.number(), () => Math.trunc(Math.random() * 1000000)),
  // ボードごとのシードのとき 2 枚目以降が使うシード (1 枚目は seed)
  extraBoardSeeds: vb.fallback(vb.array(vb.number()), () => []),
  mode: vb.object({
    pointsCalculate: pointsCalculateModeSchema,
    cellSize: cellSizeModeSchema,
    boardSize: boardSizeSchema,
    boardCount: boardCountSchema,
    allowSameElementOccurrence: allowSameElementOccurrenceSchema,
    seedScope: seedScopeSchema,
    keepMarksOnSeedChange: vb.fallback(vb.boolean(), false),
  }),
  color: vb.object({
    default: vb.object({
      // 隠すボードのビットフラグ
      // - `0b01`: 1 つ目のボードを隠す
      // - `0b10`: 2 つ目のボードを隠す
      hiddenBoardBits: vb.fallback(
        vb.pipe(vb.number(), vb.safeInteger(), vb.minValue(0), vb.maxValue(3)),
        0,
      ),
    }),
    colors: vb.array(vb.fallback(vb.string(), randomHexColor)),
  }),
  // マスごとの塗り色 (ボード × マス。0 = 未塗り, 1.. = colors の添字 + 1)。空配列は全て未塗り
  // 添字はセルの並び順 (normal ではラスタ順、random では generateRandomRects が返した順)
  marks: vb.fallback(
    vb.pipe(
      vb.array(
        vb.pipe(
          vb.array(vb.pipe(vb.number(), vb.safeInteger(), vb.minValue(0), vb.maxValue(COLORS_MAX))),
          vb.maxLength(MARK_CELLS_MAX),
        ),
      ),
      vb.maxLength(BOARD_COUNT_MAX),
    ),
    () => [],
  ),
  // ボードごとの手動得点 (整数、負も可)。足りない分は 0。空配列は全て 0
  customPoints: vb.fallback(
    vb.pipe(
      vb.array(
        vb.pipe(
          vb.number(),
          vb.safeInteger(),
          vb.minValue(-CUSTOM_POINT_MAX),
          vb.maxValue(CUSTOM_POINT_MAX),
        ),
      ),
      vb.maxLength(CUSTOM_POINTS_COUNT_MAX),
    ),
    () => [],
  ),
});

export type LegacyGameStatus = vb.InferOutput<typeof legacyGameStatusSchema>;

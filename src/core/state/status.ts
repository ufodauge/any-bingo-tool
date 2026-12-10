// URL に載る状態の型: core が持つ固定の部分 (CoreStatus) と、プラグインごとのセクション (sections)
//
// core が知っているのはシード・盤サイズ・ボード枚数・パレットなど「盤面パイプラインそのもの」だけ。
// 塗りや得点のような機能の状態は、プラグインが tag で識別されるセクションとして持つ。
// node から直接読み込まれる (scripts/game-status-binary) ので import には拡張子を付ける
import * as vb from "valibot";

import { BOARD_COUNT_MAX, PLUGIN_TAG_MAX, PLUGIN_TAG_MIN } from "./limits.ts";

export const boardSizeSchema = vb.fallback(vb.pipe(vb.number(), vb.minValue(3), vb.maxValue(9)), 7);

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

// static check
for (const size of boardSizes) {
  vb.parse(boardSizeSchema, size);
}

export type BoardSize = vb.InferOutput<typeof boardSizeSchema>;

export const randomHexColor = () => {
  const hex = Math.floor(Math.random() * 0x1000000).toString(16);
  return `#${hex.padStart(6, "0")}`;
};

export const coreStatusSchema = vb.object({
  seed: vb.fallback(vb.number(), () => Math.trunc(Math.random() * 1000000)),
  // ボードごとのシードのとき 2 枚目以降が使うシード (1 枚目は seed)
  extraBoardSeeds: vb.fallback(vb.array(vb.number()), () => []),
  boardSize: boardSizeSchema,
  // BOARD_COUNT_MAX (2) と揃える
  boardCount: vb.fallback(vb.union([vb.literal(1), vb.literal(2)]), 1),
  seedScope: seedScopeSchema,
  // シード変更で `round` のレイヤー (塗り・得点) を残すか。旧 keepMarksOnSeedChange
  keepRoundOnReseed: vb.fallback(vb.boolean(), false),
  allowSameElementOccurrence: allowSameElementOccurrenceSchema,
  palette: vb.array(vb.fallback(vb.string(), randomHexColor)),
  // 有効なレイアウトプラグインの tag。どのプラグインかは registry が決めるので範囲だけ見る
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
  /** #rrggbb */
  palette: string[];
  layoutTag: number;
};

export type GameStatus = {
  core: CoreStatus;
  /** tag -> 各プラグインの状態 (decode 済み)。無い tag は empty 扱い */
  sections: Record<number, unknown>;
};

export const DEFAULT_PALETTE = ["#fc5f5f", "#5661fb", "#befeee"];

/** layoutTag は core が知らないプラグインの識別子なので、呼び出し側 (registry) から受け取る */
export const createDefaultGameStatus = (layoutTag: number): GameStatus => ({
  core: {
    seed: Math.trunc(Math.random() * 1000000),
    extraBoardSeeds: [],
    boardSize: 7,
    boardCount: 1,
    seedScope: "shared",
    keepRoundOnReseed: false,
    allowSameElementOccurrence: false,
    palette: [...DEFAULT_PALETTE],
    layoutTag,
  },
  sections: {},
});

/**
 * ボードごとのシード。共通シードのときは undefined で、1 本の乱数列を全ボードで順に使う
 * (既存の盤面を変えないため)。2 枚目以降のシードが無ければ seed + i を使う
 */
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

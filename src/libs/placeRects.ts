// random 系のマス配置の乱数の使い方を 1 か所にまとめる
//
// 配置 (placeRandomRects) の乱数の消費順は盤面ごとに決まっており、変えると同じシードで別の盤面になる。
// generateBoards とレイアウトプラグイン (layout-random-rects) の両方がここを通る。
// node から直接読み込まれる (scripts/game-status-binary) ので import には拡張子を付ける
import type { Placement } from "./forms.ts";
import type { SplitMix64 } from "./random.ts";
import { generateRandomRects } from "./squarePacking.ts";

/** 正方形のみのときのタイルの辺の上限 */
const SQUARE_MAX = 3;

export const placeRandomRects = (size: number, squareOnly: boolean, rng: SplitMix64): Placement[] =>
  generateRandomRects(
    size,
    squareOnly ? Math.min(Math.floor(size / 2), SQUARE_MAX) : size,
    () => rng.nextInt(0, 100000) / 100000,
    { generateRect: !squareOnly },
  );

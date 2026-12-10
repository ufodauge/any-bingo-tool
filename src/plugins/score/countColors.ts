import type { Tile } from "../../core/topology/topology";
import type { PointsCalculateMode } from "./def";

/**
 * 値 (0 = 未塗り, 1.. = パレット番号 + 1) ごとの合計。
 * マス数 (count) は 1 タイル = 1、面積 (size) はタイルの幅 x 高さ。row のキーはタイルの anchor
 */
export const countColors = (
  tiles: readonly Tile[],
  row: readonly number[],
  colorCount: number,
  mode: PointsCalculateMode,
): number[] => {
  const totals = Array.from<number>({ length: colorCount + 1 }).fill(0);
  for (const tile of tiles) {
    const value = row[tile.key] ?? 0;
    if (value <= colorCount) {
      totals[value]! += mode === "count" ? 1 : tile.width * tile.height;
    }
  }
  return totals;
};

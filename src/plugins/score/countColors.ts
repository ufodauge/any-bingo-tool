import type { Tile } from "@any-bingo/contract/topology/topology.ts";

import type { PointsCalculateMode } from "#/plugins/score/def.ts";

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

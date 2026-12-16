import type { Tile } from "@any-bingo/contract/topology/topology.ts";

export type CountMode = "count" | "size";

const weightOf = (tile: Tile, mode: CountMode): number =>
  mode === "count" ? 1 : tile.width * tile.height;

/** @example countColors([{ key: 0, x: 0, y: 0, width: 2, height: 2 }], [1], 2, "size") // => [0, 4, 0] */
export const countColors = (
  tiles: readonly Tile[],
  row: readonly number[],
  colorCount: number,
  mode: CountMode,
): number[] => {
  const totals = Array.from<number>({ length: colorCount + 1 }).fill(0);
  for (const tile of tiles) {
    const value = row[tile.key] ?? 0;
    if (value <= colorCount) totals[value]! += weightOf(tile, mode);
  }
  return totals;
};

import type { EdgeId, Side, Topology, TileKey } from "@any-bingo/contract/topology/topology.ts";

export const sideEdges = (topology: Topology, key: TileKey, side: Side): EdgeId[] =>
  topology
    .edgesOf(key)
    .filter((e) => e.side === side)
    .map((e) => e.edge);

export const isSideOn = (
  row: readonly number[],
  edges: readonly EdgeId[],
  color: number,
): boolean => edges.length > 0 && edges.every((edge) => (row[edge] ?? 0) === color);

export const toggledSideValue = (
  row: readonly number[],
  edges: readonly EdgeId[],
  color: number,
): number => (isSideOn(row, edges, color) ? 0 : color);

export const menuColor = (toolColor: number, paletteLength: number): number =>
  paletteLength === 0 ? 0 : toolColor >= 1 && toolColor <= paletteLength ? toolColor : 1;

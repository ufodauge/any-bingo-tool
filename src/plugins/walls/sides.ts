// ⋯ メニューの上下左右トグルの判定 (純関数)
import type { EdgeId, Side, Topology, TileKey } from "../../core/topology/topology";

/** タイルの side 側の辺。大きいタイルではその側に並ぶ辺すべて */
export const sideEdges = (topology: Topology, key: TileKey, side: Side): EdgeId[] =>
  topology
    .edgesOf(key)
    .filter((e) => e.side === side)
    .map((e) => e.edge);

/** その側の辺がすべて color なら true (トグルの「入っている」状態) */
export const isSideOn = (
  row: readonly number[],
  edges: readonly EdgeId[],
  color: number,
): boolean => edges.length > 0 && edges.every((edge) => (row[edge] ?? 0) === color);

/** トグル後の値。全部その色なら消し (0)、でなければ全部その色にする */
export const toggledSideValue = (
  row: readonly number[],
  edges: readonly EdgeId[],
  color: number,
): number => (isSideOn(row, edges, color) ? 0 : color);

/**
 * メニューで使う色。ツールの色が消しゴム (0) や色数を超えた番号のときは、パレットの 1 色目。
 * パレットが空なら 0 (引ける色が無い)
 */
export const menuColor = (toolColor: number, paletteLength: number): number =>
  paletteLength === 0 ? 0 : toolColor >= 1 && toolColor <= paletteLength ? toolColor : 1;

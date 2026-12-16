import type { TileKey, Topology } from "@any-bingo/contract/topology/topology.ts";
import { tilesTouchingCenter } from "@any-bingo/rule-kit/board/center.ts";
import { touchesAny } from "@any-bingo/rule-kit/board/neighbors.ts";

export type PlacementBoard = {
  readonly topology: Topology;
  readonly isPainted: (key: TileKey) => boolean;
  readonly isFirstRound: boolean;
};

const touchesCenter = (topology: Topology, key: TileKey): boolean =>
  tilesTouchingCenter(topology).some((tile) => tile.key === key);

export const isPlaceable = (
  { topology, isPainted, isFirstRound }: PlacementBoard,
  key: TileKey,
): boolean => {
  if (isPainted(key)) return false;
  return isFirstRound ? touchesCenter(topology, key) : touchesAny(topology, key, isPainted);
};

export const placeableKeysOf = (board: PlacementBoard): TileKey[] =>
  board.topology.tiles.map((tile) => tile.key).filter((key) => isPlaceable(board, key));

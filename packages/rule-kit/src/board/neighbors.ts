import type { Tile, TileKey, Topology } from "@any-bingo/contract/topology/topology.ts";

import { tileAtUnit, unitsOfTile, type UnitPoint } from "#/board/unitGrid.ts";

const surroundingUnitsOf = (tile: Tile): UnitPoint[] =>
  unitsOfTile({
    ...tile,
    x: tile.x - 1,
    y: tile.y - 1,
    width: tile.width + 2,
    height: tile.height + 2,
  }).filter(
    ({ x, y }) => x < tile.x || y < tile.y || x >= tile.x + tile.width || y >= tile.y + tile.height,
  );

/**
 * @example touchingTileKeys(topology, centerKey) // => keys of all 8 surrounding unit tiles (corners included)
 */
export const touchingTileKeys = (topology: Topology, key: TileKey): TileKey[] => {
  const tile = topology.tileByKey(key);
  if (tile === undefined) return [];
  const touching = surroundingUnitsOf(tile).flatMap((point) => {
    const found = tileAtUnit(topology, point);
    return found === undefined ? [] : [found.key];
  });
  return [...new Set(touching)];
};

export const touchesAny = (
  topology: Topology,
  key: TileKey,
  isTarget: (other: TileKey) => boolean,
): boolean => touchingTileKeys(topology, key).some(isTarget);

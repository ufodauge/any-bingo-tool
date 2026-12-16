import type { Lattice, Tile, Topology } from "@any-bingo/contract/topology/topology.ts";

export type UnitPoint = { readonly x: number; readonly y: number };

export const UNIT_DIRECTIONS: readonly UnitPoint[] = [
  { x: 0, y: -1 },
  { x: 1, y: -1 },
  { x: 1, y: 0 },
  { x: 1, y: 1 },
  { x: 0, y: 1 },
  { x: -1, y: 1 },
  { x: -1, y: 0 },
  { x: -1, y: -1 },
];

export const isInsideLattice = ({ width, height }: Lattice, { x, y }: UnitPoint): boolean =>
  x >= 0 && y >= 0 && x < width && y < height;

export const tileAtUnit = (topology: Topology, point: UnitPoint): Tile | undefined => {
  if (!isInsideLattice(topology.lattice, point)) return undefined;
  const index = topology.tileIndexAt[point.x + point.y * topology.lattice.width];
  return index === undefined || index < 0 ? undefined : topology.tiles[index];
};

export const unitsOfTile = ({ x, y, width, height }: Tile): UnitPoint[] =>
  Array.from({ length: width * height }, (_, i) => ({
    x: x + (i % width),
    y: y + Math.floor(i / width),
  }));

export const unitStep = (from: UnitPoint, direction: UnitPoint, distance = 1): UnitPoint => ({
  x: from.x + direction.x * distance,
  y: from.y + direction.y * distance,
});

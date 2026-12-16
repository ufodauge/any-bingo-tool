import type { Lattice, Tile, Topology } from "@any-bingo/contract/topology/topology.ts";

import { tileAtUnit, type UnitPoint } from "#/board/unitGrid.ts";

const CENTER_RADIUS = 1;

type UnitSpan = { readonly from: number; readonly to: number };

/**
 * @example centerSpanOf(5) // => { from: 1, to: 3 }
 * @example centerSpanOf(6) // => { from: 1, to: 4 }
 */
export const centerSpanOf = (side: number): UnitSpan => ({
  from: Math.floor((side - 1) / 2) - CENTER_RADIUS,
  to: Math.ceil((side - 1) / 2) + CENTER_RADIUS,
});

export const centerUnitsOf = ({ width, height }: Lattice): UnitPoint[] => {
  const across = centerSpanOf(width);
  const down = centerSpanOf(height);
  return Array.from({ length: down.to - down.from + 1 }, (_, dy) =>
    Array.from({ length: across.to - across.from + 1 }, (_, dx) => ({
      x: across.from + dx,
      y: down.from + dy,
    })),
  ).flat();
};

export const tilesTouchingCenter = (topology: Topology): Tile[] => [
  ...new Set(centerUnitsOf(topology.lattice).flatMap((point) => tileAtUnit(topology, point) ?? [])),
];

import type { Topology } from "@any-bingo/contract/topology/topology.ts";
import { buildTopology } from "@any-bingo/contract/topology/topology.ts";
import type { Placement } from "@any-bingo/contract/util/geometry.ts";

export const topologyWithBigTiles = (side: number, bigTiles: readonly Placement[]): Topology => {
  const covered = new Set(
    bigTiles.flatMap(({ x, y, width, height }) =>
      Array.from(
        { length: width * height },
        (_, i) => x + (i % width) + (y + Math.floor(i / width)) * side,
      ),
    ),
  );
  const units: Placement[] = Array.from({ length: side * side }, (_, i) => ({
    x: i % side,
    y: Math.floor(i / side),
    width: 1,
    height: 1,
  })).filter(({ x, y }) => !covered.has(x + y * side));
  return buildTopology({ width: side, height: side }, new Uint8Array(side * side).fill(1), [
    ...bigTiles,
    ...units,
  ]);
};

export const unitTopology = (side: number): Topology => topologyWithBigTiles(side, []);

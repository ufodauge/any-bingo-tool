import { buildTopology, type Topology } from "#/core/topology/topology.ts";
import type { Placement, Rect } from "#/core/util/geometry.ts";

type Point = Pick<Placement, "x" | "y">;

export type CellShape = {
  readonly rect: Rect;
  readonly position: Point;
};

export const topologyFromCells = (cells: readonly CellShape[], size: number): Topology => {
  const present = new Uint8Array(size * size);
  const rects = cells.map(({ rect, position }) => {
    for (let dy = 0; dy < rect.height; dy++) {
      for (let dx = 0; dx < rect.width; dx++) {
        const x = position.x + dx;
        const y = position.y + dy;
        if (x < size && y < size) present[x + y * size] = 1;
      }
    }
    return { x: position.x, y: position.y, width: rect.width, height: rect.height };
  });
  return buildTopology({ width: size, height: size }, present, rects);
};

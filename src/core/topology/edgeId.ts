import type { EdgeId, Lattice } from "#/core/topology/topology.ts";

export type EdgeOrientation = "horizontal" | "vertical";

export type EdgePosition = {
  readonly orientation: EdgeOrientation;
  readonly x: number;
  readonly y: number;
};

export const horizontalEdgeCountOf = ({ width, height }: Lattice): number => (height + 1) * width;

export const edgeCountOf = (lattice: Lattice): number =>
  horizontalEdgeCountOf(lattice) + lattice.height * (lattice.width + 1);

/**
 * @example decodeEdge({ width: 3, height: 2 }, 4) // => { orientation: "horizontal", x: 1, y: 1 }
 * @example decodeEdge({ width: 3, height: 2 }, 9) // => { orientation: "vertical", x: 0, y: 0 }
 * @example decodeEdge({ width: 3, height: 2 }, 12) // => { orientation: "vertical", x: 3, y: 1 }
 */
export const decodeEdge = (lattice: Lattice, edge: EdgeId): EdgePosition => {
  const horizontalCount = horizontalEdgeCountOf(lattice);
  if (!Number.isInteger(edge) || edge < 0 || edge >= edgeCountOf(lattice)) {
    throw new Error(`Edge out of range: ${edge}`);
  }
  if (edge < horizontalCount) {
    return {
      orientation: "horizontal",
      x: edge % lattice.width,
      y: Math.floor(edge / lattice.width),
    };
  }
  const verticalIndex = edge - horizontalCount;
  const columns = lattice.width + 1;
  return {
    orientation: "vertical",
    x: verticalIndex % columns,
    y: Math.floor(verticalIndex / columns),
  };
};

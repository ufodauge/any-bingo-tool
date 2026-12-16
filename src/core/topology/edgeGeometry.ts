import { decodeEdge, type EdgeOrientation } from "@any-bingo/contract/topology/edgeId.ts";
import type { EdgeId, Lattice, Side } from "@any-bingo/contract/topology/topology.ts";

type EdgeCell = { readonly x: number; readonly y: number; readonly side: Side };

const edgeCell = (lattice: Lattice, edge: EdgeId): EdgeCell => {
  const { width, height } = lattice;
  const { orientation, x, y } = decodeEdge(lattice, edge);
  if (orientation === "horizontal") {
    return y < height ? { x, y, side: "top" } : { x, y: height - 1, side: "bottom" };
  }
  return x < width ? { x, y, side: "left" } : { x: width - 1, y, side: "right" };
};

export type EdgeTrack = {
  readonly column: number;
  readonly row: number;
  readonly orientation: EdgeOrientation;
};

/**
 * @example edgeTrack({ width: 3, height: 2 }, 0) // => { column: 2, row: 1, orientation: "horizontal" }
 * @example edgeTrack({ width: 3, height: 2 }, 9) // => { column: 1, row: 2, orientation: "vertical" }
 * @example edgeTrack({ width: 3, height: 2 }, 12) // => { column: 7, row: 2, orientation: "vertical" }
 */
export const edgeTrack = (lattice: Lattice, edge: EdgeId): EdgeTrack => {
  const { x, y, side } = edgeCell(lattice, edge);
  switch (side) {
    case "top":
      return { column: 2 * x + 2, row: 2 * y + 1, orientation: "horizontal" };
    case "bottom":
      return { column: 2 * x + 2, row: 2 * y + 3, orientation: "horizontal" };
    case "left":
      return { column: 2 * x + 1, row: 2 * y + 2, orientation: "vertical" };
    case "right":
      return { column: 2 * x + 3, row: 2 * y + 2, orientation: "vertical" };
  }
};

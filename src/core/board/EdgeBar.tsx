import type { EdgeId, Lattice } from "@any-bingo/contract/topology/topology.ts";
import type { ComponentPropsWithoutRef, CSSProperties, ReactNode } from "react";

import { edgeTrack } from "#/core/topology/edgeGeometry.ts";

export const BOARD_GAP_PX = 8;

export const EDGE_LINE_THICKNESS = "max(4px, calc(var(--cell-size, 0px) * 0.07))";

export const EDGE_INSET = "15%";

type Props = Omit<ComponentPropsWithoutRef<"div">, "style"> & {
  lattice: Lattice;
  edge: EdgeId;
  thickness: string;
  inset: string;
  style?: CSSProperties;
};

export const EdgeBar = ({ lattice, edge, thickness, inset, style, ...rest }: Props): ReactNode => {
  const { column, row, orientation } = edgeTrack(lattice, edge);
  const alongEdge = `calc(100% - 2 * ${inset})`;
  const size: CSSProperties =
    orientation === "vertical"
      ? { width: thickness, height: alongEdge }
      : { width: alongEdge, height: thickness };
  return (
    <div
      {...rest}
      data-orientation={orientation}
      style={{ gridColumn: column, gridRow: row, placeSelf: "unsafe center", ...size, ...style }}
    />
  );
};

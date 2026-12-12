import type { ComponentPropsWithoutRef, CSSProperties, ReactNode } from "react";

import { edgeTrack } from "#/core/topology/edgeGeometry.ts";
import type { EdgeId, Lattice } from "#/core/topology/topology.ts";

export const BOARD_GAP_PX = 8;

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
      style={{ gridColumn: column, gridRow: row, placeSelf: "unsafe center", ...size, ...style }}
    />
  );
};

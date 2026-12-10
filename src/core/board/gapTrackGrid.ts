import type { Lattice } from "../topology/topology";
import type { BoardGridProps } from "../plugin/definePlugin";
import { BOARD_GAP_PX } from "./EdgeBar";

const tracks = (count: number): string =>
  `${BOARD_GAP_PX}px repeat(${count}, var(--cell-size) ${BOARD_GAP_PX}px)`;

export const gapTrackGridProps = (lattice: Lattice): BoardGridProps => ({
  className: "grid pointer-events-none",
  style: {
    gridTemplateColumns: tracks(lattice.width),
    gridTemplateRows: tracks(lattice.height),
    margin: `${-BOARD_GAP_PX}px`,
  },
});

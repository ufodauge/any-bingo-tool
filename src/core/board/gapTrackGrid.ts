import type { Lattice } from "@any-bingo/contract/topology/topology.ts";

import { BOARD_GAP_PX } from "#/core/board/EdgeBar.tsx";
import type { BoardGridProps } from "#/core/plugin/definePlugin.ts";

import styles from "#/core/board/gapTrackGrid.module.css";

const tracks = (count: number): string =>
  `${BOARD_GAP_PX}px repeat(${count}, var(--cell-size) ${BOARD_GAP_PX}px)`;

export const gapTrackGridProps = (lattice: Lattice): BoardGridProps => ({
  className: styles.tracks,
  style: {
    gridTemplateColumns: tracks(lattice.width),
    gridTemplateRows: tracks(lattice.height),
    margin: `${-BOARD_GAP_PX}px`,
  },
});

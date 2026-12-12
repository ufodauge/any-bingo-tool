import { useAtomValue } from "jotai";
import type { ReactNode } from "react";

import { EDGE_INSET, EDGE_LINE_THICKNESS, EdgeBar } from "#/core/board/EdgeBar.tsx";
import { gapTrackGridProps } from "#/core/board/gapTrackGrid.ts";
import type { BoardOverlayProps, Plugin } from "#/core/plugin/definePlugin.ts";
import { paletteAtom } from "#/core/state/coreAtoms.ts";
import type { KeyedRows } from "#/core/state/keyed.ts";
import { useKeyedRow } from "#/core/state/useKeyedRow.ts";

import styles from "#/plugins/walls/WallsOverlay.module.css";

type Props = BoardOverlayProps & { plugin: Plugin<KeyedRows> };

export const WallsOverlay = ({ plugin, boardIndex, topology }: Props): ReactNode => {
  const palette = useAtomValue(paletteAtom);
  const row = useKeyedRow(plugin, boardIndex);

  const walls = Array.from({ length: topology.edgeCount }, (_, edge) => {
    const value = row[edge] ?? 0;
    const color = value === 0 ? undefined : palette[value - 1];
    if (color === undefined || !topology.isVisibleEdge(edge)) return null;
    return (
      <EdgeBar
        key={edge}
        lattice={topology.lattice}
        edge={edge}
        thickness={EDGE_LINE_THICKNESS}
        inset={EDGE_INSET}
        data-wall={edge}
        className={styles.wall}
        style={{ backgroundColor: color }}
      />
    );
  });

  return <div {...gapTrackGridProps(topology.lattice)}>{walls}</div>;
};

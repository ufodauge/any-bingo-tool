import { useAtomValue } from "jotai";
import type { CSSProperties, ReactNode } from "react";

import { BOARD_GAP_PX, EdgeBar } from "../../core/board/EdgeBar";
import { gapTrackGridProps } from "../../core/board/gapTrackGrid";
import type { BoardOverlayProps, Plugin } from "../../core/plugin/definePlugin";
import { paletteAtom } from "../../core/state/coreAtoms";
import type { KeyedRows } from "../../core/state/keyed";
import { useKeyedRow } from "../../core/state/useKeyedRow";

const WALL_THICKNESS = "max(4px, calc(var(--cell-size, 0px) * 0.07))";

const WALL_INSET = `calc(${-BOARD_GAP_PX / 2}px + ${WALL_THICKNESS} / 4)`;

const wallOutline = "0 0 0 1px color-mix(in oklab, var(--color-base-content) 40%, transparent)";

const wallStyle = (color: string): CSSProperties => ({
  backgroundColor: color,
  boxShadow: wallOutline,
});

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
        thickness={WALL_THICKNESS}
        inset={WALL_INSET}
        data-wall={edge}
        className="rounded-[2px]"
        style={wallStyle(color)}
      />
    );
  });

  return <div {...gapTrackGridProps(topology.lattice)}>{walls}</div>;
};

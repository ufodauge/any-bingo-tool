import { useStore } from "jotai";
import type { CSSProperties, ReactNode } from "react";

import { BOARD_GAP_PX, EDGE_INSET, EDGE_LINE_THICKNESS, EdgeBar } from "#/core/board/EdgeBar.tsx";
import { gapTrackGridProps } from "#/core/board/gapTrackGrid.ts";
import type { BoardSlotProps, ToolDef } from "#/core/plugin/definePlugin.ts";
import { beginPointerTransaction } from "#/core/state/queryParams.ts";

import styles from "#/core/board/EdgeTargets.module.css";

const TARGET_THICKNESS = `max(${BOARD_GAP_PX + 12}px, 16px)`;
const LINE_STYLE = { "--edge-line": EDGE_LINE_THICKNESS } as CSSProperties;

type Props = BoardSlotProps & { tool: ToolDef };

export const EdgeTargets = ({ boardIndex, topology, tool }: Props): ReactNode => {
  const store = useStore();
  const edges = Array.from({ length: topology.edgeCount }, (_, edge) =>
    topology.isVisibleEdge(edge) ? (
      <EdgeBar
        key={edge}
        lattice={topology.lattice}
        edge={edge}
        thickness={TARGET_THICKNESS}
        inset={EDGE_INSET}
        className={styles.target}
        style={LINE_STYLE}
        data-edge={edge}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
          }
          beginPointerTransaction();
          tool.onEdge?.({ kind: "down", boardIndex, topology, edge, store });
        }}
        onPointerEnter={(e) => {
          if (e.buttons === 1) {
            tool.onEdge?.({ kind: "drag-enter", boardIndex, topology, edge, store });
          }
        }}
      />
    ) : null,
  );
  return <div {...gapTrackGridProps(topology.lattice)}>{edges}</div>;
};

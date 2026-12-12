import { useStore } from "jotai";
import type { ReactNode } from "react";

import type { BoardSlotProps, ToolDef } from "#/core/plugin/definePlugin.ts";
import { beginPointerTransaction } from "#/core/state/queryParams.ts";
import { BOARD_GAP_PX, EdgeBar } from "#/core/board/EdgeBar.tsx";
import { gapTrackGridProps } from "#/core/board/gapTrackGrid.ts";

const TARGET_THICKNESS = `max(${BOARD_GAP_PX + 12}px, 16px)`;
const TARGET_INSET = "15%";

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
        inset={TARGET_INSET}
        className="hover:bg-base-content/20 rounded-full"
        data-edge={edge}
        style={{ pointerEvents: "auto", touchAction: "none" }}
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

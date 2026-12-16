import type { Target } from "@any-bingo/contract/target.ts";
import type { Topology } from "@any-bingo/contract/topology/topology.ts";
import { edgeAppearanceOf } from "@any-bingo/engine/appearance.ts";
import type { ToolEntry } from "@any-bingo/engine/tools.ts";
import { useAtomValue } from "jotai";
import type { CSSProperties, ReactNode } from "react";

import { engineScopeAtom } from "#/app/scope.ts";
import { BOARD_GAP_PX, EDGE_INSET, EDGE_LINE_THICKNESS, EdgeBar } from "#/core/board/EdgeBar.tsx";
import { gapTrackGridProps } from "#/core/board/gapTrackGrid.ts";
import { cssColorOf } from "#/core/view/color.ts";
import {
  isDragging,
  isPrimaryButton,
  releasePointerCaptureIfHeld,
  useToolGesture,
} from "#/features/board/gesture.ts";

import styles from "#/features/board/EdgeLayer.module.css";

const TARGET_THICKNESS = `max(${BOARD_GAP_PX + 12}px, 16px)`;
const LINE_STYLE = { "--edge-line": EDGE_LINE_THICKNESS } as CSSProperties;

type Props = { boardIndex: number; topology: Topology; entry: ToolEntry | undefined };

export const EdgeLayer = ({ boardIndex, topology, entry }: Props): ReactNode => {
  const scope = useAtomValue(engineScopeAtom);
  const gesture = useToolGesture();
  const targeted = entry?.tool.listensTo.includes("edge") === true;
  const edges = Array.from({ length: topology.edgeCount }, (_, edge) => edge).filter((edge) =>
    topology.isVisibleEdge(edge),
  );
  const targetOf = (edge: number): Target => ({ kind: "edge", boardIndex, edge });

  return (
    <div {...gapTrackGridProps(topology.lattice)}>
      {edges.map((edge) => {
        const { color } = edgeAppearanceOf(scope, boardIndex, edge);
        if (color === undefined) return null;
        return (
          <EdgeBar
            key={`wall-${edge}`}
            lattice={topology.lattice}
            edge={edge}
            thickness={EDGE_LINE_THICKNESS}
            inset={EDGE_INSET}
            data-wall={edge}
            className={styles.wall}
            style={{ backgroundColor: cssColorOf(color) }}
          />
        );
      })}
      {targeted &&
        entry !== undefined &&
        edges.map((edge) => (
          <EdgeBar
            key={`target-${edge}`}
            lattice={topology.lattice}
            edge={edge}
            thickness={TARGET_THICKNESS}
            inset={EDGE_INSET}
            className={styles.target}
            style={LINE_STYLE}
            data-edge={edge}
            onPointerDown={(e) => {
              if (!isPrimaryButton(e)) return;
              releasePointerCaptureIfHeld(e.currentTarget, e.pointerId);
              gesture.press(entry, targetOf(edge));
            }}
            onPointerEnter={(e) => {
              if (isDragging(e)) gesture.enter(entry, targetOf(edge));
            }}
            onPointerUp={() => gesture.release(entry, targetOf(edge))}
          />
        ))}
    </div>
  );
};

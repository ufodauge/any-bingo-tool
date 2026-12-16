import type { Target } from "@any-bingo/contract/target.ts";
import type { Topology } from "@any-bingo/contract/topology/topology.ts";
import type { ToolEntry } from "@any-bingo/engine/tools.ts";
import type { ReactNode } from "react";

import type { BoardGridProps } from "#/core/board/gapTrackGrid.ts";
import {
  isDragging,
  isPrimaryButton,
  releasePointerCaptureIfHeld,
  useToolGesture,
} from "#/features/board/gesture.ts";

import styles from "#/features/board/UnitTargets.module.css";

type Props = {
  boardIndex: number;
  topology: Topology;
  entry: ToolEntry;
  gridProps: BoardGridProps;
};

export const UnitTargets = ({ boardIndex, topology, entry, gridProps }: Props): ReactNode => {
  const gesture = useToolGesture();
  const { width, height } = topology.lattice;
  const targetOf = (unit: number): Target => ({ kind: "unit", boardIndex, unit });
  return (
    <div {...gridProps}>
      {Array.from({ length: width * height }, (_, unit) => (
        <div
          key={unit}
          data-unit={unit}
          data-present={topology.present[unit] ? "" : undefined}
          className={styles.unit}
          style={{ gridColumn: (unit % width) + 1, gridRow: Math.floor(unit / width) + 1 }}
          onPointerDown={(e) => {
            if (!isPrimaryButton(e)) return;
            releasePointerCaptureIfHeld(e.currentTarget, e.pointerId);
            gesture.press(entry, targetOf(unit));
          }}
          onPointerEnter={(e) => {
            if (isDragging(e)) gesture.enter(entry, targetOf(unit));
          }}
          onPointerUp={() => gesture.release(entry, targetOf(unit))}
        />
      ))}
    </div>
  );
};

import type { Topology } from "@any-bingo/contract/topology/topology.ts";
import { ghostOf } from "@any-bingo/engine/gestures.ts";
import { DragDropProvider, DragOverlay } from "@dnd-kit/react";
import { useAtomValue, useSetAtom } from "jotai";
import { useState, type ReactNode } from "react";

import { activeToolAtom } from "#/app/activeTool.ts";
import { moveTileAtom, pressToolAtom, releaseToolAtom } from "#/app/run.ts";
import { engineScopeAtom } from "#/app/scope.ts";
import {
  GrabContext,
  dragDataOf,
  targetOfData,
  tileMoveOf,
  type Grab,
} from "#/features/board/boardDrag.ts";
import { GhostView } from "#/features/board/GhostView.tsx";

import styles from "#/features/board/BoardDrag.module.css";

type Props = { topology: Topology; boardIndex: number; children: ReactNode };

export const BoardDrag = ({ topology, boardIndex, children }: Props): ReactNode => {
  const entry = useAtomValue(activeToolAtom);
  const scope = useAtomValue(engineScopeAtom);
  const press = useSetAtom(pressToolAtom);
  const release = useSetAtom(releaseToolAtom);
  const moveTile = useSetAtom(moveTileAtom);
  const [grab, setGrab] = useState<Grab | undefined>();

  return (
    <DragDropProvider
      onDragStart={({ operation }) => {
        const data = dragDataOf(operation.source?.data);
        if (data === undefined) return;
        if (data.kind === "tile-move") {
          setGrab({ kind: "tile-move", target: data.target });
          return;
        }
        if (entry === undefined) return;
        setGrab({
          kind: "tool",
          entry,
          target: data.target,
          memo: press(entry, data.target),
          ghost: ghostOf(scope, entry, data.target),
        });
      }}
      onDragEnd={({ canceled, operation }) => {
        setGrab(undefined);
        const dropTarget = targetOfData(operation.target?.data);
        if (grab === undefined || canceled || dropTarget === undefined) return;
        if (grab.kind === "tool") {
          release(grab.entry, dropTarget, grab.memo);
          return;
        }
        const move = tileMoveOf(grab.target, dropTarget);
        if (move !== undefined) moveTile(move);
      }}
    >
      <GrabContext value={grab}>{children}</GrabContext>
      <DragOverlay className={styles.overlay} dropAnimation={null}>
        {grab === undefined ? null : (
          <GhostView grab={grab} topology={topology} boardIndex={boardIndex} />
        )}
      </DragOverlay>
    </DragDropProvider>
  );
};

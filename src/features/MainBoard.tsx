import { boardHeaderViews } from "@any-bingo/engine/views.ts";
import { useAtomValue } from "jotai";
import { memo } from "react";

import { engineScopeAtom } from "#/app/scope.ts";
import { BoardView } from "#/features/board/BoardView.tsx";
import type { BoardData } from "#/features/store/layout.ts";
import { PluginViewNodes } from "#/features/views/PluginViewNodes.tsx";

import styles from "#/features/MainBoard.module.css";

type Props = {
  board: BoardData;
  boardIndex: number;
  scale: number;
};

const BoardHeader = ({ boardIndex }: { boardIndex: number }) => {
  const scope = useAtomValue(engineScopeAtom);
  return boardHeaderViews(scope, boardIndex).map(({ pluginId, value }) => (
    <PluginViewNodes key={pluginId} pluginId={pluginId} nodes={value} />
  ));
};

export const MainBoard = memo(function MainBoard({ board, boardIndex, scale }: Props) {
  return (
    <div className={styles.main}>
      <div className={styles.header}>
        <div className={styles.panels}>
          <BoardHeader boardIndex={boardIndex} />
        </div>
      </div>
      <BoardView board={board} boardIndex={boardIndex} scale={scale} />
    </div>
  );
});

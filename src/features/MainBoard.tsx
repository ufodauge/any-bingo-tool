import { memo } from "react";

import { BoardView } from "#/core/board/BoardView.tsx";
import type { BoardData } from "#/core/board/types.ts";
import { BoardHeaderPanels } from "#/core/plugin/panels.tsx";
import type { BoardCount } from "#/features/store/schemas.ts";

import styles from "#/features/MainBoard.module.css";

type Props = {
  board: BoardData;
  boardIndex: BoardCount;
  scale: number;
};

export const MainBoard = memo(function MainBoard({ board, boardIndex, scale }: Props) {
  return (
    <div className={styles.main}>
      <div className={styles.header}>
        <div className={styles.panels}>
          <BoardHeaderPanels boardIndex={boardIndex} topology={board.topology} />
        </div>
      </div>
      <BoardView board={board} boardIndex={boardIndex} scale={scale} />
    </div>
  );
});

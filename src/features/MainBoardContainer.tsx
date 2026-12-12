import { useAtomValue } from "jotai";
import { ViewTransition } from "react";

import { BoardScaleSlider } from "#/features/BoardScaleSlider.tsx";
import { MainBoard } from "#/features/MainBoard.tsx";
import { boardScaleAtom } from "#/features/store/boardSize.ts";
import { boardsAtom } from "#/features/store/layout.ts";
import { isBoardCount } from "#/features/store/schemas.ts";

import styles from "#/features/MainBoardContainer.module.css";

export const MainBoardContainer = () => {
  const boards = useAtomValue(boardsAtom);
  const scale = useAtomValue(boardScaleAtom);

  return (
    <div className={styles.container}>
      <div className={styles.boards}>
        {boards.map((board, boardIndex) =>
          isBoardCount(boardIndex) ? (
            <ViewTransition key={boardIndex} enter="fade" exit="fade" update="none">
              <MainBoard board={board} boardIndex={boardIndex} scale={scale} />
            </ViewTransition>
          ) : (
            <></>
          ),
        )}
      </div>
      <BoardScaleSlider />
    </div>
  );
};

import { useAtomValue } from "jotai";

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
            <MainBoard key={boardIndex} board={board} boardIndex={boardIndex} scale={scale} />
          ) : (
            <></>
          ),
        )}
      </div>
      <BoardScaleSlider />
    </div>
  );
};

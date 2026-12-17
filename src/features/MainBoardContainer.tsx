import { useAtomValue } from "jotai";
import { useRef, ViewTransition } from "react";

import { GestureContext, type Gesture } from "#/features/board/gesture.ts";
import { BoardScaleSlider } from "#/features/BoardScaleSlider.tsx";
import { GuideBand } from "#/features/GuideBand.tsx";
import { HandoutPanel } from "#/features/HandoutPanel.tsx";
import { MainBoard } from "#/features/MainBoard.tsx";
import { boardScaleAtom } from "#/features/store/boardSize.ts";
import { boardsAtom } from "#/features/store/layout.ts";

import styles from "#/features/MainBoardContainer.module.css";

export const MainBoardContainer = () => {
  const boards = useAtomValue(boardsAtom);
  const scale = useAtomValue(boardScaleAtom);
  const gestureRef = useRef<Gesture | undefined>(undefined);

  return (
    <GestureContext value={gestureRef}>
      <div className={styles.workspace}>
        <div className={styles.container}>
          <GuideBand />
          <div className={styles.boards}>
            {boards.map((board, boardIndex) => (
              <ViewTransition key={boardIndex} enter="fade" exit="fade" update="none">
                <MainBoard board={board} boardIndex={boardIndex} scale={scale} />
              </ViewTransition>
            ))}
          </div>
          <BoardScaleSlider />
        </div>
        <div className={styles.handout}>
          <HandoutPanel />
        </div>
      </div>
    </GestureContext>
  );
};

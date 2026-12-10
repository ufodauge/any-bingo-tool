import { useAtomValue } from "jotai";

import { BoardScaleSlider } from "./BoardScaleSlider";
import { MainBoard } from "./MainBoard";
import { boardScaleAtom } from "./store/boardSize";
import { boardsAtom } from "./store/layout";
import { isBoardCount } from "./store/schemas";

export const MainBoardContainer = () => {
  const boards = useAtomValue(boardsAtom);
  const scale = useAtomValue(boardScaleAtom);

  return (
    <div className="relative h-full min-h-0">
      <div
        className="grid h-full min-h-0 grid-flow-col-dense items-stretch"
        style={{ gridAutoColumns: "minmax(0, 1fr)" }}
      >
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

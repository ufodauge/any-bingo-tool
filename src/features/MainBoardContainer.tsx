import { useAtomValue } from "jotai";

import { BoardScaleSlider } from "#/features/BoardScaleSlider.tsx";
import { MainBoard } from "#/features/MainBoard.tsx";
import { boardScaleAtom } from "#/features/store/boardSize.ts";
import { boardsAtom } from "#/features/store/layout.ts";
import { isBoardCount } from "#/features/store/schemas.ts";

export const MainBoardContainer = () => {
  const boards = useAtomValue(boardsAtom);
  const scale = useAtomValue(boardScaleAtom);

  return (
    <div className="grid h-full min-h-0 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)]">
      <div
        className="col-start-1 row-start-1 grid h-full min-h-0 grid-flow-col-dense items-stretch"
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

import { memo } from "react";

import { BoardView } from "#/core/board/BoardView.tsx";
import type { BoardData } from "#/core/board/types.ts";
import { BoardHeaderPanels } from "#/core/plugin/panels.tsx";
import type { BoardCount } from "#/features/store/schemas.ts";

type Props = {
  board: BoardData;
  boardIndex: BoardCount;
  scale: number;
};

export const MainBoard = memo(function MainBoard({ board, boardIndex, scale }: Props) {
  return (
    <div className="grid h-full min-h-0 grid-rows-[auto_minmax(0,1fr)] gap-2 p-6">
      <div className="flex w-0 min-w-full flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BoardHeaderPanels boardIndex={boardIndex} topology={board.topology} />
        </div>
      </div>
      <BoardView board={board} boardIndex={boardIndex} scale={scale} />
    </div>
  );
});

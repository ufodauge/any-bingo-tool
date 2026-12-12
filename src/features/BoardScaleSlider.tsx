import { useAtom } from "jotai";

import { boardScaleAtom, MAX_BOARD_SCALE, MIN_BOARD_SCALE } from "#/features/store/boardSize.ts";

export const BoardScaleSlider = () => {
  const [boardScale, setBoardScale] = useAtom(boardScaleAtom);

  return (
    <label
      className="col-start-1 row-start-1 mr-2 flex h-6 self-end justify-self-end items-center gap-1 opacity-60 transition-opacity focus-within:opacity-100 hover:opacity-100"
      title="盤面の自動フィットサイズに対する倍率"
    >
      <input
        type="range"
        className="range range-xs w-20"
        value={boardScale}
        min={MIN_BOARD_SCALE}
        max={MAX_BOARD_SCALE}
        onChange={(e) => setBoardScale(e.currentTarget.valueAsNumber)}
      />
      <span className="w-9 text-right text-xs">{boardScale}%</span>
    </label>
  );
};

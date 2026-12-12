import { useAtom } from "jotai";

import { Slider } from "#/core/ui/Slider.tsx";
import { boardScaleAtom, MAX_BOARD_SCALE, MIN_BOARD_SCALE } from "#/features/store/boardSize.ts";
import { boardMessages } from "#/messages/board.ts";

import styles from "#/features/BoardScaleSlider.module.css";

export const BoardScaleSlider = () => {
  const [boardScale, setBoardScale] = useAtom(boardScaleAtom);

  return (
    <div className={styles.scale}>
      <Slider
        label={boardMessages.scale}
        value={boardScale}
        min={MIN_BOARD_SCALE}
        max={MAX_BOARD_SCALE}
        onChange={setBoardScale}
      />
      <span className={styles.value}>{boardMessages.percent(boardScale)}</span>
    </div>
  );
};

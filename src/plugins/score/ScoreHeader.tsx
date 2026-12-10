import { useAtom, useAtomValue } from "jotai";
import { memo, type ReactNode } from "react";

import type { BoardSlotProps, Plugin } from "../../core/plugin/definePlugin";
import { gameStatusAtom } from "../../core/state/gameStatus";
import { paletteAtom } from "../../core/state/coreAtoms";
import { useKeyedRow } from "../../core/state/useKeyedRow";
import { SquarePlus, Weight } from "lucide-react";
import { fillPlugin, withUnpainted } from "../fill";
import { layoutRandomRectsPlugin } from "../layout-random-rects";
import { countColors } from "./countColors";
import type { PointsCalculateMode } from "./def";

type Props = BoardSlotProps & { plugin: Plugin<PointsCalculateMode> };

// 面積で数える意味があるのは、大きさがばらつくレイアウトのときだけ
const useIsVariableLayout = (): boolean =>
  useAtomValue(gameStatusAtom).core.layoutTag === layoutRandomRectsPlugin.tag;

const PointsCalculateModeToggle = ({ plugin }: { plugin: Plugin<PointsCalculateMode> }) => {
  const [mode, setMode] = useAtom(plugin.stateAtom);

  return (
    <label className="btn btn-circle btn-sm swap swap-rotate">
      <input
        type="checkbox"
        checked={mode === "size"}
        onChange={(e) => setMode(e.currentTarget.checked ? "size" : "count")}
      />
      <div className="swap-off fill-current">
        <SquarePlus className="size-full" />
      </div>
      <div className="swap-on fill-current">
        <Weight className="size-full" />
      </div>
    </label>
  );
};

const ColorCounter = memo(function ColorCounter({ boardIndex, topology, plugin }: Props) {
  const palette = withUnpainted(useAtomValue(paletteAtom));
  const mode = useAtomValue(plugin.stateAtom);
  const row = useKeyedRow(fillPlugin, boardIndex);
  const totals = countColors(topology.tiles, row, palette.length - 1, mode);

  return (
    <div className="flex flex-wrap items-center gap-2">
      {palette.map((color, i) => (
        <div className={`grid w-6 justify-stretch`} key={`point-${i}`}>
          <span className="text-base-content text-center font-bold">{totals[i]}</span>
          <span
            className="outline-base-content/20 h-1 rounded-full outline-1"
            style={{
              backgroundColor: color,
            }}
          ></span>
        </div>
      ))}
    </div>
  );
});

/** ボード見出し: 集計の単位の切り替えと、色ごとの集計 */
export const ScoreHeader = (props: Props): ReactNode => {
  const isVariableLayout = useIsVariableLayout();

  return (
    <>
      {isVariableLayout && <PointsCalculateModeToggle plugin={props.plugin} />}
      <ColorCounter {...props} />
    </>
  );
};

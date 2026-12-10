import { useAtomValue, useStore } from "jotai";
import type { ReactNode } from "react";

import type { CellMenuProps, Plugin } from "../../core/plugin/definePlugin";
import { paletteAtom } from "../../core/state/coreAtoms";
import type { KeyedRows } from "../../core/state/keyed";
import { setKeyedValues } from "../../core/state/keyedWrite";
import { useKeyedRow } from "../../core/state/useKeyedRow";
import type { Side } from "../../core/topology/topology";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, type LucideIcon } from "lucide-react";
import { wallsPaintColorAtom } from "./paintColor";
import { isSideOn, menuColor, sideEdges, toggledSideValue } from "./sides";

type Props = CellMenuProps & { plugin: Plugin<KeyedRows> };

const SIDES: { side: Side; Icon: LucideIcon; label: string; place: string }[] = [
  { side: "top", Icon: ArrowUp, label: "上", place: "col-start-2 row-start-1" },
  { side: "left", Icon: ArrowLeft, label: "左", place: "col-start-1 row-start-2" },
  { side: "right", Icon: ArrowRight, label: "右", place: "col-start-3 row-start-2" },
  { side: "bottom", Icon: ArrowDown, label: "下", place: "col-start-2 row-start-3" },
];

/**
 * ⋯ メニューの「壁」: このマスの上下左右の壁を切り替える。
 * 大きいタイルでは、その側に並ぶ辺すべてをまとめて切り替える (全部その色なら消す、でなければ全部その色に)。
 * 色はツールで選んでいる色 (消しゴムや未選択ならパレットの 1 色目)。続けて切り替えられるよう、閉じない
 */
export const WallsMenuSection = ({ plugin, boardIndex, topology, tile }: Props): ReactNode => {
  const store = useStore();
  const palette = useAtomValue(paletteAtom);
  const toolColor = useAtomValue(wallsPaintColorAtom);
  const row = useKeyedRow(plugin, boardIndex);
  const color = menuColor(toolColor, palette.length);

  return (
    <div className="grid gap-2">
      <h3 className="text-sm font-bold">壁</h3>
      <div className="grid w-fit grid-cols-3 grid-rows-3 gap-1">
        {SIDES.map(({ side, Icon, label, place }) => {
          const edges = sideEdges(topology, tile.key, side);
          const on = isSideOn(row, edges, color);
          return (
            <span key={side} className={`tooltip ${place}`} data-tip={label}>
              <button
                type="button"
                aria-label={label}
                aria-pressed={on}
                disabled={color === 0}
                className={`btn btn-square btn-sm ${on ? "btn-active" : ""}`}
                style={{ color: palette[color - 1] }}
                onClick={() =>
                  setKeyedValues(
                    store,
                    plugin,
                    boardIndex,
                    edges,
                    toggledSideValue(row, edges, color),
                  )
                }
              >
                <span className="size-5 fill-current">
                  <Icon className="size-full" />
                </span>
              </button>
            </span>
          );
        })}
      </div>
    </div>
  );
};

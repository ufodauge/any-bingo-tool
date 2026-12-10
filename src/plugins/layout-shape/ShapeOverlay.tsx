import { useAtomValue, useStore } from "jotai";
import type { ReactNode } from "react";

import { useActiveToolAtom } from "../../core/plugin/context";
import type { BoardOverlayProps, Plugin } from "../../core/plugin/definePlugin";
import { beginPointerTransaction } from "../../core/state/queryParams";
import { resolveTool } from "../../core/tool/tools";
import { useTools } from "../../core/tool/useTools";
import { editUnit } from "./edit";
import type { ShapeState } from "./shape";

export const SHAPE_TOOL_ID = "shape.edit";

type Props = BoardOverlayProps & { plugin: Plugin<ShapeState> };

/**
 * 外形を編集するツールの間だけ、欠けたマスを点線の枠で出す。それ以外のときは何も描かない。
 * 欠けたマスにはタイルが無く押せないので、ここで当たり判定を持つ (有るマスのタイルはツールの onTile が受ける)
 */
export const ShapeOverlay = ({ plugin, topology, gridProps }: Props): ReactNode => {
  const store = useStore();
  const tools = useTools();
  const toolId = useAtomValue(useActiveToolAtom());
  if (resolveTool(tools, toolId)?.id !== SHAPE_TOOL_ID) {
    return null;
  }

  const { width, height } = topology.lattice;
  const cells: ReactNode[] = [];
  for (let u = 0; u < width * height; u++) {
    if (topology.present[u]) continue;
    cells.push(
      <div
        key={u}
        data-absent={u}
        className="border-base-content/40 hover:bg-base-content/10 cursor-pointer rounded-md border-2 border-dashed"
        style={{
          gridColumn: (u % width) + 1,
          gridRow: Math.floor(u / width) + 1,
          // 重ねる枠は pointer-events を切ってあるので、欠けたマスだけ受ける
          pointerEvents: "auto",
          touchAction: "none",
        }}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          // タッチは押した要素に pointer が固定され、別のマスへ入っても pointerenter が来ないので外す
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
          }
          beginPointerTransaction();
          editUnit(store, plugin, u, "down");
        }}
        onPointerEnter={(e) => {
          if (e.buttons === 1) {
            editUnit(store, plugin, u, "drag-enter");
          }
        }}
      />,
    );
  }
  return <div {...gridProps}>{cells}</div>;
};

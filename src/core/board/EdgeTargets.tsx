import { useStore } from "jotai";
import type { ReactNode } from "react";

import type { BoardOverlayProps, ToolDef } from "../plugin/definePlugin";
import { beginPointerTransaction } from "../state/queryParams";
import { BOARD_GAP_PX, EdgeBar } from "./EdgeBar";

// 当たり判定の太さ。gap (8px) だけでは狙えないので広げる (スマホの指でも押せる 16px 以上)
const TARGET_THICKNESS = `max(${BOARD_GAP_PX + 12}px, 16px)`;
// 長さは辺の中央 70%。角で隣り合う 2 本の判定が重ならないようにする
const TARGET_INSET = "15%";

type Props = BoardOverlayProps & { tool: ToolDef };

/**
 * 辺ごとの透明な当たり判定。edgeTargets のツールが選ばれている間だけ BoardView が重ねる。
 * 押した辺は "down"、押したまま別の辺に入ると "drag-enter" をツールへ渡す。
 * down から pointerup までは、タイルのペイントと同じく 1 件の undo にまとめる
 */
export const EdgeTargets = ({ boardIndex, topology, gridProps, tool }: Props): ReactNode => {
  const store = useStore();
  const edges: ReactNode[] = [];
  for (let edge = 0; edge < topology.edgeCount; edge++) {
    if (!topology.isVisibleEdge(edge)) continue;
    edges.push(
      <EdgeBar
        key={edge}
        lattice={topology.lattice}
        edge={edge}
        thickness={TARGET_THICKNESS}
        inset={TARGET_INSET}
        className="hover:bg-base-content/20 rounded-full"
        data-edge={edge}
        style={{ pointerEvents: "auto", touchAction: "none" }}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          // タッチは押した要素に pointer が固定され、別の辺へ入っても pointerenter が来ないので外す
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
          }
          beginPointerTransaction();
          tool.onEdge?.({ kind: "down", boardIndex, topology, edge, store });
        }}
        onPointerEnter={(e) => {
          if (e.buttons === 1) {
            tool.onEdge?.({ kind: "drag-enter", boardIndex, topology, edge, store });
          }
        }}
      />,
    );
  }
  return (
    <div {...gridProps} className={`${gridProps.className} pointer-events-none`}>
      {edges}
    </div>
  );
};

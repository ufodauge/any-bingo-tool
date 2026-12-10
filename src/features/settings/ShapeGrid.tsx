import { useStore } from "jotai";
import type { ReactNode } from "react";

import { beginPointerTransaction } from "../../core/state/queryParams";
import { layoutShapePlugin } from "../../plugins/layout-shape";
import { editUnit } from "../../plugins/layout-shape/edit";
import type { ShapeState } from "../../plugins/layout-shape/shape";

type Props = { shape: ShapeState };

/**
 * 外形を編集する小さなグリッド (設定用)。有効なマスは塗り、欠けたマスは薄い点線の枠で区別する。
 * 操作は盤上の shape.edit ツールと同じ editUnit を使い、押したマスの切り替え・ドラッグでの塗りつぶし・
 * 最後の 1 マスを消せない仕様をそろえる。ドラッグ全体で undo 1 件 (beginPointerTransaction)
 */
export const ShapeGrid = ({ shape }: Props): ReactNode => {
  const store = useStore();
  const { width, height, present } = shape;
  return (
    <div
      role="group"
      aria-label="外形"
      className="grid w-fit gap-1 select-none"
      style={{
        gridTemplateColumns: `repeat(${width}, 1.5rem)`,
        gridTemplateRows: `repeat(${height}, 1.5rem)`,
        // タッチでもドラッグで塗れるよう、ブラウザのスクロールを止める
        touchAction: "none",
      }}
    >
      {present.map((on, u) => (
        <button
          key={u}
          type="button"
          data-cell={u}
          aria-pressed={on === 1}
          aria-label={`${(u % width) + 1}, ${Math.floor(u / width) + 1}`}
          className={`cursor-pointer rounded-sm border-2 ${
            on
              ? "bg-primary border-primary"
              : "border-base-content/30 hover:bg-base-content/10 border-dashed bg-transparent"
          }`}
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            // タッチは押した要素に pointer が固定され、別のマスへ入っても pointerenter が来ないので外す
            if (e.currentTarget.hasPointerCapture(e.pointerId)) {
              e.currentTarget.releasePointerCapture(e.pointerId);
            }
            beginPointerTransaction();
            editUnit(store, layoutShapePlugin, u, "down");
          }}
          onPointerEnter={(e) => {
            if (e.buttons === 1) {
              editUnit(store, layoutShapePlugin, u, "drag-enter");
            }
          }}
          // キーボード操作 (Enter / Space) は click で受ける。マウス・タッチは down で済んでいるので detail 0 のときだけ
          onClick={(e) => {
            if (e.detail === 0) {
              editUnit(store, layoutShapePlugin, u, "down");
            }
          }}
        />
      ))}
    </div>
  );
};

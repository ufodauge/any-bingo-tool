import { definePlugin } from "../../core/plugin/definePlugin";
import { Shapes } from "lucide-react";
import { editUnit } from "./edit";
import { layoutShapeDef } from "./def";
import { SHAPE_TOOL_ID, ShapeOverlay } from "./ShapeOverlay";

export { clampShapeSize, fullShape, resizeShape } from "./shape";
export type { ShapeState } from "./shape";

export const layoutShapePlugin = definePlugin({
  ...layoutShapeDef,
  BoardOverlay: (props) => <ShapeOverlay plugin={layoutShapePlugin} {...props} />,
  tools: [
    {
      id: SHAPE_TOOL_ID,
      label: "形を編集",
      Icon: Shapes,
      // 自由な形のときしか意味がないので、そのレイアウトが選ばれている間だけ出す
      forLayout: layoutShapeDef.tag,
      // タイルは 1x1 で anchor = 単位マス id。click は down の直後にも来るので無視する (切り替えが二重になる)
      onTile: ({ kind, store, tile }) => {
        if (kind !== "click") {
          editUnit(store, layoutShapePlugin, tile.key, kind);
        }
      },
    },
  ],
});

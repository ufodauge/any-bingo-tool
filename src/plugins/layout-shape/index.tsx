import { definePlugin } from "../../core/plugin/definePlugin";
import { Hexagon, Shapes } from "lucide-react";
import { editUnit } from "./edit";
import { layoutShapeDef } from "./def";
import { SHAPE_TOOL_ID, ShapeOverlay } from "./ShapeOverlay";

export { clampShapeSize, fullShape, resizeShape } from "./shape";
export type { ShapeState } from "./shape";

export const layoutShapePlugin = definePlugin({
  ...layoutShapeDef,
  Icon: Hexagon,
  BoardOverlay: (props) => <ShapeOverlay plugin={layoutShapePlugin} {...props} />,
  tools: [
    {
      id: SHAPE_TOOL_ID,
      label: "形を編集",
      Icon: Shapes,
      forLayout: layoutShapeDef.tag,
      onTile: ({ kind, store, tile }) => {
        if (kind !== "click") {
          editUnit(store, layoutShapePlugin, tile.key, kind);
        }
      },
    },
  ],
});

import { Hexagon, Shapes } from "lucide-react";

import { definePlugin } from "#/core/plugin/definePlugin.ts";
import { layoutShapeDef } from "#/plugins/layout-shape/def.ts";
import { editUnit } from "#/plugins/layout-shape/edit.ts";
import { SHAPE_TOOL_ID, ShapeOverlay } from "#/plugins/layout-shape/ShapeOverlay.tsx";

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

import { Square, SquareDashed } from "lucide-react";

import { definePlugin } from "#/core/plugin/definePlugin.ts";
import { setKeyedValues } from "#/core/state/keyedWrite.ts";
import { outlineMessages } from "#/messages/plugins/outline.ts";
import { decorateOutline } from "#/plugins/outline/decorate.ts";
import { outlineDef } from "#/plugins/outline/def.ts";
import { OutlineMenuSection } from "#/plugins/outline/OutlineMenuSection.tsx";
import { outlinePaintColorAtom } from "#/plugins/outline/paintColor.ts";
import { OutlinePaintOptions } from "#/plugins/outline/PaintOptions.tsx";

export const outlinePlugin = definePlugin({
  ...outlineDef,
  Icon: SquareDashed,
  decorateTile: decorateOutline,
  tools: [
    {
      id: "outline.paint",
      label: outlineMessages.paintTool,
      Icon: Square,
      Options: OutlinePaintOptions,
      onTile: ({ store, boardIndex, tile }) =>
        setKeyedValues(
          store,
          outlinePlugin,
          boardIndex,
          [tile.key],
          store.get(outlinePaintColorAtom),
        ),
    },
  ],
  CellMenuSection: (props) => <OutlineMenuSection plugin={outlinePlugin} {...props} />,
});

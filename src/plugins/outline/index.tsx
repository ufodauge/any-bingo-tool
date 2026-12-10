import { definePlugin } from "../../core/plugin/definePlugin";
import { setKeyedValues } from "../../core/state/keyedWrite";
import { Square } from "lucide-react";
import { decorateOutline } from "./decorate";
import { outlineDef } from "./def";
import { outlinePaintColorAtom } from "./paintColor";
import { OutlineMenuSection } from "./OutlineMenuSection";
import { OutlinePaintOptions } from "./PaintOptions";

export const outlinePlugin = definePlugin({
  ...outlineDef,
  decorateTile: decorateOutline,
  tools: [
    {
      id: "outline.paint",
      label: "縁どり",
      Icon: Square,
      Options: OutlinePaintOptions,
      // fill.paint と同じ動き。down・drag-enter・click のどれでも同じ色を付ける (down の直後の click は同じ値なので変化しない)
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

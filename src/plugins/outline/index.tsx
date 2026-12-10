import { definePlugin } from "../../core/plugin/definePlugin";
import { setKeyedValues } from "../../core/state/keyedWrite";
import { Square, SquareDashed } from "lucide-react";
import { decorateOutline } from "./decorate";
import { outlineDef } from "./def";
import { outlinePaintColorAtom } from "./paintColor";
import { OutlineMenuSection } from "./OutlineMenuSection";
import { OutlinePaintOptions } from "./PaintOptions";

export const outlinePlugin = definePlugin({
  ...outlineDef,
  Icon: SquareDashed,
  decorateTile: decorateOutline,
  tools: [
    {
      id: "outline.paint",
      label: "縁どり",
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

import { BrickWall, Fence } from "lucide-react";

import { definePlugin } from "#/core/plugin/definePlugin.ts";
import { setKeyedValues } from "#/core/state/keyedWrite.ts";
import { wallsMessages } from "#/messages/plugins/walls.ts";
import { wallsDef } from "#/plugins/walls/def.ts";
import { wallsPaintColorAtom } from "#/plugins/walls/paintColor.ts";
import { WallsPaintOptions } from "#/plugins/walls/PaintOptions.tsx";
import { WallsMenuSection } from "#/plugins/walls/WallsMenuSection.tsx";
import { WallsOverlay } from "#/plugins/walls/WallsOverlay.tsx";

export const wallsPlugin = definePlugin(() => {
  let valueBeingDragged = 0;

  return {
    ...wallsDef,
    Icon: Fence,
    BoardOverlay: (props) => <WallsOverlay plugin={wallsPlugin} {...props} />,
    tools: [
      {
        id: "walls.draw",
        label: wallsMessages.drawTool,
        Icon: BrickWall,
        Options: WallsPaintOptions,
        edgeTargets: true,
        onEdge: ({ kind, store, boardIndex, edge }) => {
          if (kind === "down") {
            const color = store.get(wallsPaintColorAtom);
            const current = store.get(wallsPlugin.stateAtom)[boardIndex]?.[edge] ?? 0;
            valueBeingDragged = current === color ? 0 : color;
          }
          setKeyedValues(store, wallsPlugin, boardIndex, [edge], valueBeingDragged);
        },
      },
    ],
    CellMenuSection: (props) => <WallsMenuSection plugin={wallsPlugin} {...props} />,
  };
});

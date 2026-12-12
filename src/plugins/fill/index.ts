import { MousePointerClick, PaintBucket, PaintRoller } from "lucide-react";

import { definePlugin, type AtomStore } from "#/core/plugin/definePlugin.ts";
import { setKeyedValues } from "#/core/state/keyedWrite.ts";
import { fillMessages } from "#/messages/plugins/fill.ts";
import { cycleTile } from "#/plugins/fill/actions.ts";
import { decorateFill } from "#/plugins/fill/decorate.ts";
import { fillDef } from "#/plugins/fill/def.ts";
import { fillPaintColorAtom } from "#/plugins/fill/paintColor.ts";
import { PaintOptions } from "#/plugins/fill/PaintOptions.tsx";

export { UNPAINTED_COLOR, withUnpainted } from "#/plugins/fill/colors.ts";

export const fillPlugin = definePlugin({
  ...fillDef,
  Icon: PaintBucket,
  decorateTile: decorateFill,
  tools: [
    {
      id: "fill.cycle",
      label: fillMessages.cycleTool,
      Icon: MousePointerClick,
      primary: true,
      onTile: ({ kind, store, boardIndex, tile }) => {
        if (kind === "click") {
          cycleTile(store, fillPlugin, boardIndex, tile.key);
        }
      },
    },
    {
      id: "fill.paint",
      label: fillMessages.paintTool,
      Icon: PaintRoller,
      Options: PaintOptions,
      onTile: ({ store, boardIndex, tile }) =>
        setKeyedValues(store, fillPlugin, boardIndex, [tile.key], store.get(fillPaintColorAtom)),
    },
  ],
});

export const paintTiles = (
  store: AtomStore,
  boardIndex: number,
  keys: readonly number[],
  value: number,
): void => setKeyedValues(store, fillPlugin, boardIndex, keys, value);

import { definePlugin, type AtomStore } from "../../core/plugin/definePlugin";
import { setKeyedValues } from "../../core/state/keyedWrite";
import { PaintBucket, PaintRoller } from "lucide-react";
import { cycleTile } from "./actions";
import { decorateFill } from "./decorate";
import { fillDef } from "./def";
import { fillPaintColorAtom } from "./paintColor";
import { PaintOptions } from "./PaintOptions";

export { UNPAINTED_COLOR, withUnpainted } from "./colors";
export { fillPaintColorAtom, LEGACY_OPERATION_MODE_KEY } from "./paintColor";

export const fillPlugin = definePlugin({
  ...fillDef,
  Icon: PaintBucket,
  decorateTile: decorateFill,
  tools: [
    {
      id: "fill.cycle",
      label: "色送り",
      primary: true,
      onTile: ({ kind, store, boardIndex, tile }) => {
        if (kind === "click") {
          cycleTile(store, fillPlugin, boardIndex, tile.key);
        }
      },
    },
    {
      id: "fill.paint",
      label: "ペイント",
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

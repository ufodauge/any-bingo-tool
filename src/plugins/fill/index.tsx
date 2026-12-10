import { definePlugin, type AtomStore } from "../../core/plugin/definePlugin";
import { setKeyedValues } from "../../core/state/keyedWrite";
import { PaintRoller } from "lucide-react";
import { cycleTile } from "./actions";
import { decorateFill } from "./decorate";
import { fillDef } from "./def";
import { fillPaintColorAtom } from "./paintColor";
import { PaintOptions } from "./PaintOptions";

export { UNPAINTED_COLOR, withUnpainted } from "./colors";
export { fillPaintColorAtom, LEGACY_OPERATION_MODE_KEY } from "./paintColor";

export const fillPlugin = definePlugin({
  ...fillDef,
  decorateTile: decorateFill,
  // fill.cycle が registry の先頭のツールなので、ツール未選択のときの既定になる
  tools: [
    {
      id: "fill.cycle",
      label: "色送り",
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
      // ペイントは down・drag-enter で塗り、click でも同じ色で塗る (down の直後の click は同じ値なので変化しない)
      onTile: ({ store, boardIndex, tile }) =>
        setKeyedValues(store, fillPlugin, boardIndex, [tile.key], store.get(fillPaintColorAtom)),
    },
  ],
});

/** 複数のタイルを 1 回の書き込みで同じ値にする */
export const paintTiles = (
  store: AtomStore,
  boardIndex: number,
  keys: readonly number[],
  value: number,
): void => setKeyedValues(store, fillPlugin, boardIndex, keys, value);

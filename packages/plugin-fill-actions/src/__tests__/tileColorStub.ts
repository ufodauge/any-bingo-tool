import { keyedRowsState, type KeyedRows } from "@any-bingo/contract/keyed.ts";
import { COLORS_MAX } from "@any-bingo/contract/limits.ts";
import { definePlugin, provide } from "@any-bingo/contract/plugin.ts";
import { tileColorPort } from "@any-bingo/contract/ports/tileColor.ts";

export const TILE_COLOR_TAG = 10;

export const tileColorStub = definePlugin<{ readonly state: KeyedRows }>({
  id: "tile-color-stub",
  tag: TILE_COLOR_TAG,
  label: "stub",
  icon: "paint-bucket",
  state: keyedRowsState({
    keySpace: "tile",
    lifetime: "round",
    valueMax: COLORS_MAX,
    holdsPaletteNumbers: true,
  }),
  provides: [
    provide({
      port: tileColorPort,
      query: (rows) => rows,
      apply: (rows) => rows,
    }),
  ],
});

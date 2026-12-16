import type { PaletteNumber } from "@any-bingo/contract/color.ts";
import type { LocalStateDecl } from "@any-bingo/contract/state.ts";

export type OutlineLocal = { readonly paintColor: PaletteNumber };

const DEFAULT_PAINT_COLOR: PaletteNumber = 1;

const isPaletteNumber = (value: unknown): value is PaletteNumber =>
  typeof value === "number" && Number.isInteger(value) && value >= 0;

const paintColorOf = (json: unknown): unknown =>
  typeof json === "object" && json !== null && "paintColor" in json ? json.paintColor : undefined;

export const outlineLocal: LocalStateDecl<OutlineLocal> = {
  persistence: "device",
  empty: () => ({ paintColor: DEFAULT_PAINT_COLOR }),
  accept: (json) => {
    const paintColor = paintColorOf(json);
    return isPaletteNumber(paintColor) ? { paintColor } : undefined;
  },
};

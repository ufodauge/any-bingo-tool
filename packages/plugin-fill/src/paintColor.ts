import { NO_PALETTE_NUMBER, type PaletteNumber } from "@any-bingo/contract/color.ts";
import type { LocalStateDecl } from "@any-bingo/contract/state.ts";

export type FillLocal = { readonly paintColor: PaletteNumber };

const isPaletteNumber = (value: unknown): value is PaletteNumber =>
  typeof value === "number" && Number.isInteger(value) && value >= NO_PALETTE_NUMBER;

const paintColorOf = (json: unknown): unknown =>
  typeof json === "object" && json !== null && "paintColor" in json ? json.paintColor : undefined;

export const fillLocal: LocalStateDecl<FillLocal> = {
  persistence: "device",
  empty: () => ({ paintColor: NO_PALETTE_NUMBER }),
  accept: (json) => {
    const paintColor = paintColorOf(json);
    return isPaletteNumber(paintColor) ? { paintColor } : undefined;
  },
};

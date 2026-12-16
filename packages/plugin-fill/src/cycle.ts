import type { PaletteNumber } from "@any-bingo/contract/color.ts";

/** @example nextColorInCycle(2, 2) // => 0 */
export const nextColorInCycle = (color: PaletteNumber, colorCount: number): PaletteNumber =>
  (color + 1) % (colorCount + 1);

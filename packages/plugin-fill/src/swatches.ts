import { paletteColor, tokenColor, type ColorRef } from "@any-bingo/contract/color.ts";

import { fillMessages } from "#/messages.ts";

export const unpaintedAndPalette = (colorCount: number): readonly ColorRef[] => [
  tokenColor("unpainted"),
  ...Array.from({ length: colorCount }, (_, i) => paletteColor(i + 1)),
];

export const swatchLabelsOf = (colorCount: number): readonly string[] => [
  fillMessages.unpainted,
  ...Array.from({ length: colorCount }, (_, i) => fillMessages.colorNumber(i + 1)),
];

import { paletteColor, tokenColor, type ColorRef } from "@any-bingo/contract/color.ts";

import { fillActionsMessages } from "#/messages.ts";

export const unpaintedAndPalette = (colorCount: number): readonly ColorRef[] => [
  tokenColor("unpainted"),
  ...Array.from({ length: colorCount }, (_, i) => paletteColor(i + 1)),
];

export const swatchLabelsOf = (colorCount: number): readonly string[] => [
  fillActionsMessages.unpainted,
  ...Array.from({ length: colorCount }, (_, i) => fillActionsMessages.colorNumber(i + 1)),
];

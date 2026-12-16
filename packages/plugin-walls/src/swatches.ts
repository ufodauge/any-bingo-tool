import { paletteColor, type ColorRef } from "@any-bingo/contract/color.ts";
import type { ViewNode } from "@any-bingo/contract/view.ts";

import { wallsMessages } from "#/messages.ts";

export const wallSwatches = <I>(colorCount: number, selected: number, intent: I): ViewNode<I> => ({
  kind: "swatches",
  label: wallsMessages.paintColor,
  colors: Array.from({ length: colorCount }, (_, i): ColorRef => paletteColor(i + 1)),
  itemLabels: Array.from({ length: colorCount }, (_, i) => wallsMessages.colorNumber(i + 1)),
  shape: "bar",
  none: { icon: "eraser", label: wallsMessages.eraser },
  selected,
  intent,
});

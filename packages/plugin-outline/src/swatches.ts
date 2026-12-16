import { paletteColor, type ColorRef } from "@any-bingo/contract/color.ts";
import type { ViewNode } from "@any-bingo/contract/view.ts";

import { outlineMessages } from "#/messages.ts";

export const outlineSwatches = <I>(
  colorCount: number,
  selected: number,
  intent: I,
  closesMenu?: true,
): ViewNode<I> => ({
  kind: "swatches",
  label: outlineMessages.paintColor,
  colors: Array.from({ length: colorCount }, (_, i): ColorRef => paletteColor(i + 1)),
  itemLabels: Array.from({ length: colorCount }, (_, i) => outlineMessages.colorNumber(i + 1)),
  shape: "ring",
  none: { icon: "ban", label: outlineMessages.none },
  selected,
  intent,
  closesMenu,
});

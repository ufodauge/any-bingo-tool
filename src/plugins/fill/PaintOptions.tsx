import { useAtom, useAtomValue } from "jotai";
import type { ReactNode } from "react";

import { paletteAtom } from "#/core/state/coreAtoms.ts";
import { SwatchPicker } from "#/core/ui/SwatchPicker.tsx";
import { commonMessages } from "#/messages/common.ts";
import { fillMessages } from "#/messages/plugins/fill.ts";
import { withUnpainted } from "#/plugins/fill/colors.ts";
import { fillPaintColorAtom } from "#/plugins/fill/paintColor.ts";

const labelOf = (value: number) =>
  value === 0 ? fillMessages.unpainted : commonMessages.colorNumber(value);

export const PaintOptions = (): ReactNode => {
  const palette = withUnpainted(useAtomValue(paletteAtom));
  const [color, setColor] = useAtom(fillPaintColorAtom);

  return <SwatchPicker value={color} colors={palette} labelOf={labelOf} onChange={setColor} />;
};

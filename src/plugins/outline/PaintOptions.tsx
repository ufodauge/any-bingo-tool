import { useAtom, useAtomValue } from "jotai";
import type { ReactNode } from "react";

import { paletteAtom } from "#/core/state/coreAtoms.ts";
import { outlinePaintColorAtom } from "#/plugins/outline/paintColor.ts";
import { OutlineSwatches } from "#/plugins/outline/Swatches.tsx";

export const OutlinePaintOptions = (): ReactNode => {
  const palette = useAtomValue(paletteAtom);
  const [color, setColor] = useAtom(outlinePaintColorAtom);
  return <OutlineSwatches value={color} palette={palette} onChange={setColor} />;
};

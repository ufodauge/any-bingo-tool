import { useAtom, useAtomValue } from "jotai";
import type { ReactNode } from "react";

import { paletteAtom } from "#/core/state/coreAtoms.ts";
import { wallsPaintColorAtom } from "#/plugins/walls/paintColor.ts";
import { WallSwatches } from "#/plugins/walls/Swatches.tsx";

export const WallsPaintOptions = (): ReactNode => {
  const palette = useAtomValue(paletteAtom);
  const [color, setColor] = useAtom(wallsPaintColorAtom);
  return <WallSwatches value={color} palette={palette} onChange={setColor} />;
};

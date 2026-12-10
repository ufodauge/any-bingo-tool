import { useAtom, useAtomValue } from "jotai";
import type { ReactNode } from "react";

import { paletteAtom } from "../../core/state/coreAtoms";
import { wallsPaintColorAtom } from "./paintColor";
import { WallSwatches } from "./Swatches";

/** 壁ツールで引く色の選択 (ヘッダーに出る) */
export const WallsPaintOptions = (): ReactNode => {
  const palette = useAtomValue(paletteAtom);
  const [color, setColor] = useAtom(wallsPaintColorAtom);
  return <WallSwatches value={color} palette={palette} onChange={setColor} />;
};

import { useAtom, useAtomValue } from "jotai";
import type { ReactNode } from "react";

import { paletteAtom } from "../../core/state/coreAtoms";
import { outlinePaintColorAtom } from "./paintColor";
import { OutlineSwatches } from "./Swatches";

/** 縁どりツールで付ける色の選択 (ヘッダーに出る) */
export const OutlinePaintOptions = (): ReactNode => {
  const palette = useAtomValue(paletteAtom);
  const [color, setColor] = useAtom(outlinePaintColorAtom);
  return <OutlineSwatches value={color} palette={palette} onChange={setColor} />;
};

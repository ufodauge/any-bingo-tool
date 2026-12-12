import { useAtom, useAtomValue } from "jotai";
import type { ReactNode } from "react";

import { paletteAtom } from "#/core/state/coreAtoms.ts";
import { withUnpainted } from "#/plugins/fill/colors.ts";
import { fillPaintColorAtom } from "#/plugins/fill/paintColor.ts";

export const PaintOptions = (): ReactNode => {
  const palette = withUnpainted(useAtomValue(paletteAtom));
  const [currentColorIndex, setCurrentColorIndex] = useAtom(fillPaintColorAtom);

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {palette.map((color, i) => (
        <button
          type="button"
          key={`color-${i}`}
          className={`border-base-content/20 size-6 shrink-0 cursor-pointer rounded-full border-2 ${
            currentColorIndex === i ? "ring-primary ring-2 ring-offset-1" : ""
          }`}
          style={{ backgroundColor: color }}
          onClick={() => setCurrentColorIndex(i)}
        />
      ))}
    </div>
  );
};

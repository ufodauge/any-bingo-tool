import { useAtom, useAtomValue } from "jotai";
import { useId, type ReactNode } from "react";

import { useIconItemsAtom } from "#/core/plugin/context.tsx";
import { paletteAtom } from "#/core/state/coreAtoms.ts";
import { PieceImage } from "#/plugins/pieces/PieceImage.tsx";
import { pieceColorAtom, pieceIconAtom } from "#/plugins/pieces/selection.ts";
import { PieceSwatches } from "#/plugins/pieces/Swatches.tsx";

const ANCHOR_NAME = "--piece-picker-button";

export const PiecePlaceOptions = (): ReactNode => {
  const popoverId = useId();
  const items = useAtomValue(useIconItemsAtom());
  const palette = useAtomValue(paletteAtom);
  const [icon, setIcon] = useAtom(pieceIconAtom);
  const [color, setColor] = useAtom(pieceColorAtom);

  return (
    <div className="flex items-center gap-2">
      <span className="tooltip tooltip-bottom" data-tip="キャラ">
        <button
          type="button"
          aria-label="キャラ"
          popoverTarget={popoverId}
          className="cursor-pointer"
          style={{ anchorName: ANCHOR_NAME }}
        >
          <PieceImage url={items[icon]?.url} ringColor={palette[color - 1]} className="size-8" />
        </button>
      </span>
      <div
        id={popoverId}
        popover="auto"
        className="rounded-box bg-base-100 outline-base-300 m-0 max-h-80 w-[min(22rem,calc(100vw-1rem))] overflow-y-auto p-2 shadow-lg outline-1"
        style={{
          positionAnchor: ANCHOR_NAME,
          positionArea: "bottom span-left",
          positionTryFallbacks: "flip-block, flip-inline",
        }}
      >
        <div className="grid grid-cols-[repeat(auto-fill,minmax(2.5rem,1fr))] gap-1">
          {items.map((item, i) => (
            <button
              type="button"
              key={item.id}
              aria-label={item.label ?? item.id}
              title={item.label}
              className={`cursor-pointer rounded-full p-0.5 ${
                i === icon ? "ring-primary ring-2" : "hover:bg-base-200"
              }`}
              onClick={(e) => {
                setIcon(i);
                e.currentTarget.closest<HTMLElement>("[popover]")?.hidePopover();
              }}
            >
              <PieceImage url={item.url} className="size-9" />
            </button>
          ))}
        </div>
      </div>
      <PieceSwatches value={color} palette={palette} onChange={setColor} />
    </div>
  );
};

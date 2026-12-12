import { useAtomValue, useStore } from "jotai";
import type { ReactNode } from "react";

import { useIconItemsAtom } from "#/core/plugin/context.tsx";
import type { CellMenuProps, Plugin } from "#/core/plugin/definePlugin.ts";
import { paletteAtom } from "#/core/state/coreAtoms.ts";
import { Plus, X } from "lucide-react";
import type { PieceRows } from "#/plugins/pieces/def.ts";
import { PieceImage } from "#/plugins/pieces/PieceImage.tsx";
import { placeSelectedPiece } from "#/plugins/pieces/place.ts";
import { canPlace, removePiece } from "#/plugins/pieces/rows.ts";

type Props = CellMenuProps & { plugin: Plugin<PieceRows> };

export const PiecesMenuSection = ({ plugin, boardIndex, tile }: Props): ReactNode => {
  const store = useStore();
  const rows = useAtomValue(plugin.stateAtom);
  const items = useAtomValue(useIconItemsAtom());
  const palette = useAtomValue(paletteAtom);

  const here = (rows[boardIndex] ?? []).flatMap((piece, index) =>
    piece.key === tile.key ? [{ piece, index }] : [],
  );

  return (
    <div className="grid gap-2">
      <h3 className="text-sm font-bold">キャラ</h3>
      <div className="flex flex-wrap items-center gap-1.5">
        {here.map(({ piece, index }) => (
          <span key={index} className="grid">
            <PieceImage url={items[piece.icon]?.url} ringColor={palette[piece.color - 1]} />
            <span
              className="tooltip col-start-1 row-start-1 translate-x-1.5 -translate-y-1.5 self-start justify-self-end"
              data-tip="外す"
            >
              <button
                type="button"
                aria-label="外す"
                className="btn btn-circle btn-xs size-4 min-h-0 p-0"
                onClick={() =>
                  store.set(
                    plugin.stateAtom,
                    removePiece(store.get(plugin.stateAtom), boardIndex, index),
                  )
                }
              >
                <span className="size-3 fill-current">
                  <X className="size-full" />
                </span>
              </button>
            </span>
          </span>
        ))}
        <span className="tooltip" data-tip="キャラを置く">
          <button
            type="button"
            aria-label="キャラを置く"
            className="btn btn-circle btn-sm"
            disabled={!canPlace(rows, boardIndex)}
            onClick={() => placeSelectedPiece(store, plugin, boardIndex, tile.key)}
          >
            <span className="size-5 fill-current">
              <Plus className="size-full" />
            </span>
          </button>
        </span>
      </div>
    </div>
  );
};

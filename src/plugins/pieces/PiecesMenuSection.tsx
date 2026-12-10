import { useAtomValue, useStore } from "jotai";
import type { ReactNode } from "react";

import { useIconItemsAtom } from "../../core/plugin/context";
import type { CellMenuProps, Plugin } from "../../core/plugin/definePlugin";
import { paletteAtom } from "../../core/state/coreAtoms";
import { Plus, X } from "lucide-react";
import type { PieceRows } from "./def";
import { PieceImage } from "./PieceImage";
import { placeSelectedPiece } from "./place";
import { canPlace, removePiece } from "./rows";

type Props = CellMenuProps & { plugin: Plugin<PieceRows> };

/**
 * ⋯ メニューの「キャラ」: このタイルにいるキャラの一覧 (それぞれ外せる) と、選んでいるキャラを置くボタン。
 * 続けて操作できるよう、閉じない
 */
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
          <span key={index} className="relative">
            <PieceImage url={items[piece.icon]?.url} ringColor={palette[piece.color - 1]} />
            <span className="tooltip absolute -top-1.5 -right-1.5" data-tip="外す">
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

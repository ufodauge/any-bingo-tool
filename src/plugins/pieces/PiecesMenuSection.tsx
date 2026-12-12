import { useAtomValue, useStore } from "jotai";
import { Plus, UserRound, X } from "lucide-react";
import type { ReactNode } from "react";

import { CellMenuSection } from "#/core/board/CellMenuSection.tsx";
import { useIconItemsAtom } from "#/core/plugin/context.tsx";
import type { CellMenuProps, Plugin } from "#/core/plugin/definePlugin.ts";
import { paletteAtom } from "#/core/state/coreAtoms.ts";
import { IconButton } from "#/core/ui/IconButton.tsx";
import type { PieceRows } from "#/plugins/pieces/def.ts";
import { PieceImage } from "#/plugins/pieces/PieceImage.tsx";
import styles from "#/plugins/pieces/PiecesMenuSection.module.css";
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
    <CellMenuSection label="キャラ" Icon={UserRound}>
      <div className={styles.pieces}>
        {here.map(({ piece, index }) => (
          <span key={index} className={styles.piece}>
            <PieceImage url={items[piece.icon]?.url} ringColor={palette[piece.color - 1]} />
            <span className={styles.remove}>
              <IconButton
                Icon={X}
                label="外す"
                variant="default"
                onClick={() =>
                  store.set(
                    plugin.stateAtom,
                    removePiece(store.get(plugin.stateAtom), boardIndex, index),
                  )
                }
              />
            </span>
          </span>
        ))}
        <IconButton
          Icon={Plus}
          label="キャラを置く"
          variant="default"
          disabled={!canPlace(rows, boardIndex)}
          onClick={() => placeSelectedPiece(store, plugin, boardIndex, tile.key)}
        />
      </div>
    </CellMenuSection>
  );
};

import { useAtom, useAtomValue } from "jotai";
import { useId, type ReactNode } from "react";

import { useIconItemsAtom } from "#/core/plugin/context.ts";
import { paletteAtom } from "#/core/state/coreAtoms.ts";
import { Button } from "#/core/ui/Button.tsx";
import { Tooltip } from "#/core/ui/Tooltip.tsx";
import { piecesMessages } from "#/messages/plugins/pieces.ts";
import { PieceImage } from "#/plugins/pieces/PieceImage.tsx";
import { pieceColorAtom, pieceIconAtom } from "#/plugins/pieces/selection.ts";
import { PieceSwatches } from "#/plugins/pieces/Swatches.tsx";

import styles from "#/plugins/pieces/PlaceOptions.module.css";

const ANCHOR_NAME = "--piece-picker-button";

export const PiecePlaceOptions = (): ReactNode => {
  const popoverId = useId();
  const items = useAtomValue(useIconItemsAtom());
  const palette = useAtomValue(paletteAtom);
  const [icon, setIcon] = useAtom(pieceIconAtom);
  const [color, setColor] = useAtom(pieceColorAtom);

  return (
    <div className={styles.options}>
      <Tooltip label={piecesMessages.options}>
        <Button
          variant="quiet"
          aria-label={piecesMessages.options}
          popoverTarget={popoverId}
          className={styles.trigger}
          style={{ anchorName: ANCHOR_NAME }}
        >
          <PieceImage url={items[icon]?.url} ringColor={palette[color - 1]} />
        </Button>
      </Tooltip>
      <div id={popoverId} popover="auto" className={styles.popover}>
        <div className={styles.items}>
          {items.map((item, i) => (
            <Button
              key={item.id}
              variant="quiet"
              pressed={i === icon}
              aria-label={item.label ?? item.id}
              title={item.label}
              className={styles.item}
              onClick={(e) => {
                setIcon(i);
                e.currentTarget.closest<HTMLElement>("[popover]")?.hidePopover();
              }}
            >
              <PieceImage url={item.url} />
            </Button>
          ))}
        </div>
      </div>
      <PieceSwatches value={color} palette={palette} onChange={setColor} />
    </div>
  );
};

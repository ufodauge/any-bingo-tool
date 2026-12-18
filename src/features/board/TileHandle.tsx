import { useId, useState, type ReactNode } from "react";

import { DragHandle } from "#/core/ui/DragHandle.tsx";
import { keepsPopoverGestureOut, keepsTileGestureOut } from "#/features/board/tileControl.ts";
import { CarryToggles } from "#/features/tileMove/CarryToggles.tsx";
import { tileMoveMessages } from "#/messages/tileMove.ts";

import styles from "#/features/board/TileHandle.module.css";

export const TileHandle = (): ReactNode => {
  const popoverId = useId();
  const [open, setOpen] = useState(false);

  return (
    <>
      <span data-tile-control className={styles.handle} {...keepsTileGestureOut}>
        <DragHandle data-tile-handle="" label={tileMoveMessages.handle} popoverTarget={popoverId} />
      </span>
      <div
        id={popoverId}
        popover="auto"
        className={styles.popover}
        onToggle={(e) => {
          if (e.target === e.currentTarget) setOpen(e.newState === "open");
        }}
        {...keepsPopoverGestureOut}
      >
        {open && <CarryToggles />}
      </div>
    </>
  );
};

import type { ReactNode } from "react";

import { DragHandle } from "#/core/ui/DragHandle.tsx";
import { keepsTileGestureOut } from "#/features/board/tileControl.ts";
import { tileMoveMessages } from "#/messages/tileMove.ts";

import styles from "#/features/board/TileHandle.module.css";

export const TileHandle = (): ReactNode => (
  <span data-tile-control className={styles.handle} {...keepsTileGestureOut}>
    <DragHandle data-tile-handle="" label={tileMoveMessages.handle} />
  </span>
);

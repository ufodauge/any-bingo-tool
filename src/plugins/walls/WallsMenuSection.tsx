import type { Side } from "@any-bingo/contract/topology/topology.ts";
import { useAtomValue, useStore } from "jotai";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BrickWall,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";

import { CellMenuSection } from "#/core/board/CellMenuSection.tsx";
import type { CellMenuProps, Plugin } from "#/core/plugin/definePlugin.ts";
import { paletteAtom } from "#/core/state/coreAtoms.ts";
import type { KeyedRows } from "#/core/state/keyed.ts";
import { setKeyedValues } from "#/core/state/keyedWrite.ts";
import { useKeyedRow } from "#/core/state/useKeyedRow.ts";
import { IconButton } from "#/core/ui/IconButton.tsx";
import { wallsMessages } from "#/messages/plugins/walls.ts";
import { wallsPaintColorAtom } from "#/plugins/walls/paintColor.ts";
import { isSideOn, menuColor, sideEdges, toggledSideValue } from "#/plugins/walls/sides.ts";

import styles from "#/plugins/walls/WallsMenuSection.module.css";

type Props = CellMenuProps & { plugin: Plugin<KeyedRows> };

const SIDES: { side: Side; Icon: LucideIcon; label: string }[] = [
  { side: "top", Icon: ArrowUp, label: wallsMessages.sides.top },
  { side: "left", Icon: ArrowLeft, label: wallsMessages.sides.left },
  { side: "right", Icon: ArrowRight, label: wallsMessages.sides.right },
  { side: "bottom", Icon: ArrowDown, label: wallsMessages.sides.bottom },
];

export const WallsMenuSection = ({ plugin, boardIndex, topology, tile }: Props): ReactNode => {
  const store = useStore();
  const palette = useAtomValue(paletteAtom);
  const toolColor = useAtomValue(wallsPaintColorAtom);
  const row = useKeyedRow(plugin, boardIndex);
  const color = menuColor(toolColor, palette.length);

  return (
    <CellMenuSection label={wallsMessages.section} Icon={BrickWall}>
      <div className={styles.sides}>
        {SIDES.map(({ side, Icon, label }) => {
          const edges = sideEdges(topology, tile.key, side);
          const on = isSideOn(row, edges, color);
          return (
            <span key={side} data-side={side}>
              <IconButton
                Icon={Icon}
                label={label}
                variant="default"
                pressed={on}
                disabled={color === 0}
                style={on ? { color: palette[color - 1] } : undefined}
                onClick={() =>
                  setKeyedValues(
                    store,
                    plugin,
                    boardIndex,
                    edges,
                    toggledSideValue(row, edges, color),
                  )
                }
              />
            </span>
          );
        })}
      </div>
    </CellMenuSection>
  );
};

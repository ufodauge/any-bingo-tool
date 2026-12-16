import type { Tile } from "@any-bingo/contract/topology/topology.ts";
import { Ellipsis } from "lucide-react";
import { Fragment, useId, useState, type ReactNode } from "react";

import { usePlugins } from "#/core/plugin/context.ts";
import type { BoardSlotProps } from "#/core/plugin/definePlugin.ts";
import { Divider } from "#/core/ui/Divider.tsx";
import { IconButton } from "#/core/ui/IconButton.tsx";
import { boardMessages } from "#/messages/board.ts";

import styles from "#/core/board/CellMenu.module.css";

type Props = BoardSlotProps & { tile: Tile };

const stopPropagation = (e: { stopPropagation: () => void }): void => e.stopPropagation();

export const CellMenu = ({ boardIndex, topology, tile }: Props): ReactNode => {
  const popoverId = useId();
  const [open, setOpen] = useState(false);
  const sections = usePlugins().filter((plugin) => plugin.CellMenuSection !== undefined);

  if (sections.length === 0) {
    return null;
  }

  return (
    <>
      <span
        data-cell-menu-trigger
        className={styles.trigger}
        onClick={stopPropagation}
        onPointerDown={stopPropagation}
        onPointerEnter={stopPropagation}
      >
        <IconButton
          variant="default"
          Icon={Ellipsis}
          label={boardMessages.cellMenu}
          popoverTarget={popoverId}
        />
      </span>
      <div
        id={popoverId}
        popover="auto"
        className={styles.popover}
        onToggle={(e) => {
          if (e.target === e.currentTarget) {
            setOpen(e.newState === "open");
          }
        }}
        onClick={stopPropagation}
        onPointerDown={stopPropagation}
      >
        {open && (
          <div className={styles.sections}>
            {sections.map((plugin, i) => {
              const Section = plugin.CellMenuSection!;
              return (
                <Fragment key={plugin.id}>
                  {i > 0 && <Divider />}
                  <Section
                    boardIndex={boardIndex}
                    topology={topology}
                    tile={tile}
                    close={() => document.getElementById(popoverId)?.hidePopover()}
                  />
                </Fragment>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
};

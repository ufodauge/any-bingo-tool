import type { Tile } from "@any-bingo/contract/topology/topology.ts";
import { cellMenuViews } from "@any-bingo/engine/views.ts";
import { useAtomValue } from "jotai";
import { Ellipsis } from "lucide-react";
import { Fragment, useId, useState, type ReactNode } from "react";

import { engineScopeAtom } from "#/app/scope.ts";
import { Divider } from "#/core/ui/Divider.tsx";
import { IconButton } from "#/core/ui/IconButton.tsx";
import { MenuCloseContext } from "#/core/view/context.ts";
import { CellMenuSection } from "#/features/board/CellMenuSection.tsx";
import { PluginViewNodes } from "#/features/views/PluginViewNodes.tsx";
import { boardMessages } from "#/messages/board.ts";

import styles from "#/features/board/CellMenu.module.css";

type Props = { boardIndex: number; tile: Tile; tileIndex: number };

const stopPropagation = (e: { stopPropagation: () => void }): void => e.stopPropagation();

const MenuSections = ({ boardIndex, tile, tileIndex }: Props): ReactNode => {
  const scope = useAtomValue(engineScopeAtom);
  const sections = cellMenuViews(scope, { boardIndex, tile, tileIndex });
  return (
    <div className={styles.sections}>
      {sections.map(({ pluginId, value }, i) => (
        <Fragment key={pluginId}>
          {i > 0 && <Divider />}
          <CellMenuSection label={value.label} icon={value.icon}>
            <PluginViewNodes pluginId={pluginId} nodes={value.children} />
          </CellMenuSection>
        </Fragment>
      ))}
    </div>
  );
};

export const CellMenu = (props: Props): ReactNode => {
  const popoverId = useId();
  const [open, setOpen] = useState(false);
  const scope = useAtomValue(engineScopeAtom);
  const hasMenu = scope.resolution.active.plugins.some(
    (plugin) => plugin.views?.cellMenu !== undefined,
  );

  if (!hasMenu) return null;

  return (
    <>
      <span
        data-cell-menu-trigger
        className={styles.trigger}
        onClick={stopPropagation}
        onPointerDown={stopPropagation}
        onPointerEnter={stopPropagation}
        onPointerUp={stopPropagation}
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
        onPointerUp={stopPropagation}
      >
        {open && (
          <MenuCloseContext value={() => document.getElementById(popoverId)?.hidePopover()}>
            <MenuSections {...props} />
          </MenuCloseContext>
        )}
      </div>
    </>
  );
};

import { Fragment, useId, useState, type ReactNode } from "react";

import type { BoardSlotProps } from "../plugin/definePlugin";
import { usePlugins } from "../plugin/context";
import type { Tile } from "../topology/topology";

type Props = BoardSlotProps & { tile: Tile };

const ANCHOR_NAME = "--cell-menu-button";

/**
 * セルの ⋯ ボタンと、押すと開くメニューの枠。中身はプラグインの CellMenuSection が出す。
 * 開いている間だけ中身を描画するので、閉じたメニューのぶんの状態は購読しない
 */
export const CellMenu = ({ boardIndex, topology, tile }: Props): ReactNode => {
  const popoverId = useId();
  const [open, setOpen] = useState(false);
  const sections = usePlugins().filter((plugin) => plugin.CellMenuSection !== undefined);

  if (sections.length === 0) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        popoverTarget={popoverId}
        onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
        onPointerEnter={(e) => e.stopPropagation()}
        className="bg-base-100 border-base-300 text-base-content absolute top-0.5 right-0.5 z-10 grid size-5 cursor-pointer place-items-center rounded-full border text-xs leading-none opacity-0 group-focus-within:opacity-60 group-hover:opacity-60 group-has-[:popover-open]:opacity-100 hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-40"
        style={{ anchorName: ANCHOR_NAME }}
      >
        ⋯
      </button>
      <div
        id={popoverId}
        popover="auto"
        className="rounded-box bg-base-100 outline-base-300 absolute m-0 w-max max-w-[min(18rem,calc(100vw-1rem))] cursor-auto overflow-y-auto p-3 max-h-full shadow-lg outline-1"
        onToggle={(e) => setOpen(e.newState === "open")}
        onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
        style={{
          positionAnchor: ANCHOR_NAME,
          positionArea: "bottom span-left",
          positionTryFallbacks: "flip-block, flip-inline",
        }}
      >
        {open && (
          <div className="flex min-w-60 flex-col gap-2">
            {sections.map((plugin, i) => {
              const Section = plugin.CellMenuSection!;
              return (
                <Fragment key={plugin.id}>
                  {i > 0 && <div className="divider my-0" />}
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

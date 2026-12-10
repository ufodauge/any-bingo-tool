import { useAtomValue } from "jotai";
import { memo, type CSSProperties, type ReactNode } from "react";

import { useActiveToolAtom, usePlugins } from "../plugin/context";
import type { BoardGridProps } from "../plugin/definePlugin";
import { resolveTool } from "../tool/tools";
import { useTools } from "../tool/useTools";
import type { Lattice } from "../topology/topology";
import { BOARD_GAP_PX as GAP_PX } from "./EdgeBar";
import { EdgeTargets } from "./EdgeTargets";
import { TileView } from "./TileView";
import type { BoardData } from "./types";

type Props = {
  board: BoardData;
  boardIndex: number;
  scale: number;
};

const OVERLAY_LAYER: CSSProperties = { gridArea: "1 / 1", pointerEvents: "none" };

const fitCellSize = (container: "cqw" | "cqh", ratio: number, count: number): string =>
  `(100${container} * ${ratio} - ${GAP_PX}px * ${count - 1}) / ${count}`;

const largestFittingCellSize = (scale: number, { width, height }: Lattice): string => {
  const ratio = scale / 100;
  return `max(0px, min(${fitCellSize("cqw", ratio, width)}, ${fitCellSize("cqh", ratio, height)}))`;
};

export const BoardView = memo(function BoardView({ board, boardIndex, scale }: Props): ReactNode {
  const plugins = usePlugins();
  const overlays = plugins.filter((plugin) => plugin.BoardOverlay !== undefined);
  const toolId = useAtomValue(useActiveToolAtom());
  const tool = resolveTool(useTools(), toolId);
  const edgeTool = tool?.edgeTargets ? tool : undefined;
  const { topology } = board;

  const gridProps: BoardGridProps = {
    className: "grid gap-2",
    style: {
      gridTemplateColumns: `repeat(${topology.lattice.width}, var(--cell-size))`,
      gridAutoRows: "var(--cell-size)",
    },
  };

  const grid = (
    <div {...gridProps}>
      {topology.tiles.map((tile, i) => (
        <TileView
          key={`cell-${i}`}
          boardIndex={boardIndex}
          tile={tile}
          tileIndex={i}
          topology={topology}
          url={board.contents[i]?.url}
          className="place-self-stretch"
        />
      ))}
    </div>
  );

  return (
    <div
      className="board-area grid h-full min-h-0 w-full min-w-0 place-items-center"
      style={
        {
          containerType: "size",
          "--board-scale": scale,
          "--cell-size": largestFittingCellSize(scale, topology.lattice),
        } as CSSProperties
      }
    >
      {overlays.length === 0 && edgeTool === undefined ? (
        grid
      ) : (
        <div className="grid">
          <div style={{ gridArea: "1 / 1" }}>{grid}</div>
          {overlays.map((plugin) => {
            const Overlay = plugin.BoardOverlay!;
            return (
              <div key={plugin.id} style={OVERLAY_LAYER}>
                <Overlay boardIndex={boardIndex} topology={topology} gridProps={gridProps} />
              </div>
            );
          })}
          {edgeTool && (
            <div style={OVERLAY_LAYER}>
              <EdgeTargets boardIndex={boardIndex} topology={topology} tool={edgeTool} />
            </div>
          )}
        </div>
      )}
    </div>
  );
});

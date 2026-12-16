import type { Lattice } from "@any-bingo/contract/topology/topology.ts";
import { useAtomValue } from "jotai";
import { memo, type CSSProperties, type ReactNode } from "react";

import { BOARD_GAP_PX as GAP_PX } from "#/core/board/EdgeBar.tsx";
import { EdgeTargets } from "#/core/board/EdgeTargets.tsx";
import { TileView } from "#/core/board/TileView.tsx";
import type { BoardData } from "#/core/board/types.ts";
import { useActiveToolAtom, usePlugins } from "#/core/plugin/context.ts";
import type { BoardGridProps } from "#/core/plugin/definePlugin.ts";
import { resolveTool } from "#/core/tool/tools.ts";
import { useTools } from "#/core/tool/useTools.ts";

import styles from "#/core/board/BoardView.module.css";

type Props = {
  board: BoardData;
  boardIndex: number;
  scale: number;
};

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
    className: styles.grid,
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
        />
      ))}
    </div>
  );

  return (
    <div
      className={styles.board}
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
        <div className={styles.stack}>
          <div className={styles.layer}>{grid}</div>
          {overlays.map((plugin) => {
            const Overlay = plugin.BoardOverlay!;
            return (
              <div key={plugin.id} className={styles.overlay}>
                <Overlay boardIndex={boardIndex} topology={topology} gridProps={gridProps} />
              </div>
            );
          })}
          {edgeTool && (
            <div className={styles.overlay}>
              <EdgeTargets boardIndex={boardIndex} topology={topology} tool={edgeTool} />
            </div>
          )}
        </div>
      )}
    </div>
  );
});

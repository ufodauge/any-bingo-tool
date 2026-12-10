import { useAtomValue } from "jotai";
import { memo, type CSSProperties, type ReactNode } from "react";

import { useActiveToolAtom, usePlugins } from "../plugin/context";
import type { BoardGridProps } from "../plugin/definePlugin";
import { resolveTool } from "../tool/tools";
import { useTools } from "../tool/useTools";
import { BOARD_GAP_PX as GAP_PX } from "./EdgeBar";
import { EdgeTargets } from "./EdgeTargets";
import { TileView } from "./TileView";
import type { BoardData } from "./types";

type Props = {
  board: BoardData;
  boardIndex: number;
  /** 盤の拡大率 (%) */
  scale: number;
};

/** Topology の格子を CSS grid にして、タイルを並べる */
export const BoardView = memo(function BoardView({ board, boardIndex, scale }: Props): ReactNode {
  const plugins = usePlugins();
  const overlays = plugins.filter((plugin) => plugin.BoardOverlay !== undefined);
  const toolId = useAtomValue(useActiveToolAtom());
  const tool = resolveTool(useTools(), toolId);
  const edgeTool = tool?.edgeTargets ? tool : undefined;
  const { topology } = board;
  const { width, height } = topology.lattice;

  // 幅と高さのそれぞれに収まるマスの大きさのうち、小さいほうに合わせる
  const ratio = scale / 100;
  const fit = (container: "cqw" | "cqh", count: number) =>
    `(100${container} * ${ratio} - ${GAP_PX}px * ${count - 1}) / ${count}`;
  const cellSize = `max(0px, min(${fit("cqw", width)}, ${fit("cqh", height)}))`;

  // 重ね描きのプラグインにも同じものを渡し、タイルの grid と同じ template・gap の grid を作らせる
  const gridProps: BoardGridProps = {
    className: "grid gap-2",
    style: {
      gridTemplateColumns: `repeat(${width}, ${cellSize})`,
      gridAutoRows: cellSize,
      // 縁どり・壁の太さなど、セル幅に比例する描画のために渡す
      "--cell-size": cellSize,
    } as CSSProperties,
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
          url={board.contents[i]?.url ?? ""}
          className="place-self-stretch"
        />
      ))}
    </div>
  );

  return (
    <div
      className="board-area grid h-full min-h-0 w-full min-w-0 place-items-center"
      style={{ containerType: "size", "--board-scale": scale } as CSSProperties}
    >
      {overlays.length === 0 && edgeTool === undefined ? (
        grid
      ) : (
        // 重ね描きは、タイルの grid と同じ位置 (同じ grid-area) に置く
        <div className="grid">
          <div style={{ gridArea: "1 / 1" }}>{grid}</div>
          {overlays.map((plugin) => {
            const Overlay = plugin.BoardOverlay!;
            return (
              // 重ねる側はタイルの操作を邪魔しないよう pointer-events を切る
              <div key={plugin.id} style={{ gridArea: "1 / 1", pointerEvents: "none" }}>
                <Overlay boardIndex={boardIndex} topology={topology} gridProps={gridProps} />
              </div>
            );
          })}
          {edgeTool && (
            <div style={{ gridArea: "1 / 1", pointerEvents: "none" }}>
              <EdgeTargets
                boardIndex={boardIndex}
                topology={topology}
                gridProps={gridProps}
                tool={edgeTool}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
});

import type { Lattice } from "@any-bingo/contract/topology/topology.ts";
import { promptViews } from "@any-bingo/engine/views.ts";
import { useAtomValue, useSetAtom } from "jotai";
import { memo, type CSSProperties, type ReactNode } from "react";

import { activeToolAtom } from "#/app/activeTool.ts";
import { applyIntentAtom } from "#/app/run.ts";
import { engineScopeAtom } from "#/app/scope.ts";
import { BOARD_GAP_PX as GAP_PX } from "#/core/board/EdgeBar.tsx";
import { BoardDrag } from "#/features/board/BoardDrag.tsx";
import { EdgeLayer } from "#/features/board/EdgeLayer.tsx";
import { TileView } from "#/features/board/TileView.tsx";
import { UnitTargets } from "#/features/board/UnitTargets.tsx";
import type { BoardData } from "#/features/store/layout.ts";

import styles from "#/features/board/BoardView.module.css";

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
  const { topology } = board;
  const entry = useAtomValue(activeToolAtom);
  const scope = useAtomValue(engineScopeAtom);
  const applyIntent = useSetAtom(applyIntentAtom);
  const prompts = promptViews(scope).filter(({ value }) => value.boardIndex === boardIndex);

  const gridProps = {
    className: styles.grid,
    style: {
      gridTemplateColumns: `repeat(${topology.lattice.width}, var(--cell-size))`,
      gridAutoRows: "var(--cell-size)",
    } satisfies CSSProperties,
  };

  return (
    <div
      className={styles.board}
      data-board={boardIndex}
      style={
        {
          containerType: "size",
          "--board-scale": scale,
          "--cell-size": largestFittingCellSize(scale, topology.lattice),
        } as CSSProperties
      }
    >
      <div className={styles.stack}>
        <BoardDrag topology={topology} boardIndex={boardIndex}>
          <div className={styles.layer}>
            <div {...gridProps}>
              {topology.tiles.map((tile, i) => {
                const prompt = prompts.find(({ value }) => value.candidates.includes(tile.key));
                return (
                  <TileView
                    key={`cell-${i}`}
                    boardIndex={boardIndex}
                    tile={tile}
                    tileIndex={i}
                    defaultResource={board.contents[i]}
                    entry={entry}
                    promptPick={
                      prompt && {
                        label: prompt.value.label,
                        pick: () =>
                          applyIntent(prompt.pluginId, prompt.value.intent, {
                            kind: "number",
                            value: tile.key,
                          }),
                      }
                    }
                  />
                );
              })}
            </div>
          </div>
          <div className={styles.overlay}>
            <EdgeLayer boardIndex={boardIndex} topology={topology} entry={entry} />
          </div>
          {entry?.tool.listensTo.includes("unit") === true && (
            <div className={styles.overlay}>
              <UnitTargets
                boardIndex={boardIndex}
                topology={topology}
                entry={entry}
                gridProps={gridProps}
              />
            </div>
          )}
        </BoardDrag>
      </div>
    </div>
  );
});

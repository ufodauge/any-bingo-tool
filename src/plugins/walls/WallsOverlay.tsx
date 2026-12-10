import { useAtomValue } from "jotai";
import type { ReactNode } from "react";

import { BOARD_GAP_PX, EdgeBar } from "../../core/board/EdgeBar";
import type { BoardOverlayProps, Plugin } from "../../core/plugin/definePlugin";
import { paletteAtom } from "../../core/state/coreAtoms";
import type { KeyedRows } from "../../core/state/keyed";
import { useKeyedRow } from "../../core/state/useKeyedRow";

/** 壁の太さ。控えめにしつつ、小さい盤で細くなりすぎないよう 4px を下限にする */
const WALL_THICKNESS = "max(4px, calc(var(--cell-size, 0px) * 0.07))";

/**
 * 両端の位置。gap の中央 (格子点) までは伸ばさず、手前 (太さの 1/4) で止める。
 * 角では直交する壁が格子点の両側へ太さの半分ずつ広がるので、その分と重なれば十分つながって見え、
 * 壁の端が飛び出して長く見えるのを避けられる
 */
const WALL_INSET = `calc(${-BOARD_GAP_PX / 2}px + ${WALL_THICKNESS} / 4)`;

type Props = BoardOverlayProps & { plugin: Plugin<KeyedRows> };

/**
 * 壁を、タイルの grid と同じ template・gap の grid に重ねて描く。
 * 両端は角 (格子点) の手前まで伸ばし (WALL_INSET)、隣の壁と端が重なってつながるようにする。
 * タイルの内部に入った辺 (isVisibleEdge が false) は、データがあっても描かない
 */
export const WallsOverlay = ({ plugin, boardIndex, topology, gridProps }: Props): ReactNode => {
  const palette = useAtomValue(paletteAtom);
  const row = useKeyedRow(plugin, boardIndex);

  const walls: ReactNode[] = [];
  for (let edge = 0; edge < topology.edgeCount; edge++) {
    const value = row[edge] ?? 0;
    // パレットに無い番号 (色を減らした直後の不整合) は色が決まらないので出さない
    const color = value === 0 ? undefined : palette[value - 1];
    if (color === undefined || !topology.isVisibleEdge(edge)) continue;
    walls.push(
      <EdgeBar
        key={edge}
        lattice={topology.lattice}
        edge={edge}
        thickness={WALL_THICKNESS}
        inset={WALL_INSET}
        data-wall={edge}
        className="rounded-[2px]"
        style={{
          backgroundColor: color,
          // 外側に 1px、塗り色と同じ色でも境目が見える薄い線
          boxShadow: "0 0 0 1px color-mix(in oklab, var(--color-base-content) 40%, transparent)",
        }}
      />,
    );
  }

  return (
    <div {...gridProps} className={`${gridProps.className} pointer-events-none`}>
      {walls}
    </div>
  );
};

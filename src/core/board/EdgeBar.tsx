import type { ComponentPropsWithoutRef, CSSProperties, ReactNode } from "react";

import { edgeCell } from "../topology/edgeGeometry";
import type { EdgeId, Lattice } from "../topology/topology";

/** マスの間隔 (px)。タイルの grid の gap-2 と、辺を gap の中央に置く計算で同じ値を使う */
export const BOARD_GAP_PX = 8;

type Props = Omit<ComponentPropsWithoutRef<"div">, "style"> & {
  lattice: Lattice;
  edge: EdgeId;
  /** 線の太さ (CSS の長さ) */
  thickness: string;
  /** 辺の両端を内側に縮める長さ (CSS の長さ。負なら伸ばす) */
  inset: string;
  style?: CSSProperties;
};

/**
 * 辺 1 本ぶんの棒。タイルの grid と同じ template の grid の中で、辺が接するマスの枠 (1 マス分) に置き、
 * その枠の中で絶対配置して gap の中央へ寄せる。
 * 枠を使うので JS でサイズを測らずに済み、拡大率 (--cell-size) にもそのまま追従する
 */
export const EdgeBar = ({ lattice, edge, thickness, inset, style, ...rest }: Props): ReactNode => {
  const { x, y, side } = edgeCell(lattice, edge);
  const horizontal = side === "top" || side === "bottom";
  // 辺の中心線が gap の中央に来るよう、枠の外側へ「gap の半分 + 太さの半分」ずらす
  const offset = `calc(${-BOARD_GAP_PX / 2}px - ${thickness} / 2)`;
  const bar: CSSProperties = horizontal
    ? { position: "absolute", left: inset, right: inset, height: thickness, [side]: offset }
    : { position: "absolute", top: inset, bottom: inset, width: thickness, [side]: offset };
  return (
    <div style={{ gridColumn: x + 1, gridRow: y + 1, position: "relative" }}>
      <div {...rest} style={{ ...bar, ...style }} />
    </div>
  );
};

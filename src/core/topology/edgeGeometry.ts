import type { EdgeId, Lattice, Side } from "./topology.ts";

/** 辺が接するマス (格子上の位置) と、そのマスのどの側にあたるか */
export type EdgeCell = { readonly x: number; readonly y: number; readonly side: Side };

/**
 * 辺 id を、描画位置の基準になるマスと側に直す (番号付けは Topology と同じ)。
 * 内側の辺は「下のマスの上端」「右のマスの左端」に寄せ、外周の辺 (y = H / x = W) は
 * 最下段・右端のマスの下端・右端に置く。CSS grid では辺の位置を 1 マス分の枠でしか指せないため
 */
export const edgeCell = (lattice: Lattice, edge: EdgeId): EdgeCell => {
  const { width: W, height: H } = lattice;
  const horizontalCount = (H + 1) * W;
  if (!Number.isInteger(edge) || edge < 0 || edge >= horizontalCount + H * (W + 1)) {
    throw new Error(`Edge out of range: ${edge}`);
  }
  if (edge < horizontalCount) {
    const x = edge % W;
    const y = Math.floor(edge / W);
    return y < H ? { x, y, side: "top" } : { x, y: H - 1, side: "bottom" };
  }
  const e = edge - horizontalCount;
  const x = e % (W + 1);
  const y = Math.floor(e / (W + 1));
  return x < W ? { x, y, side: "left" } : { x: W - 1, y, side: "right" };
};

import type { Point, Rect } from "../../libs/forms";
import { buildTopology, type Topology } from "./topology";

/** 今のセル配列 (generateBoards の出力など) のうち、Topology に必要な部分だけ */
export type CellShape = {
  readonly rect: Rect;
  /** 盤面左上を原点とする格子座標 (セルが占有する領域の左上) */
  readonly position: Point;
};

/**
 * 正方形の盤 (size x size) のセル配列から Topology を作る。
 * 外形はまだ編集できないので存在するマスはセルが覆うマスと一致させる。
 * 配列の添字がそのまま tiles の添字になる (塗りの添字と同じ並び順を保つため)
 */
export const topologyFromCells = (cells: readonly CellShape[], size: number): Topology => {
  const present = new Uint8Array(size * size);
  const rects = cells.map(({ rect, position }) => {
    for (let dy = 0; dy < rect.height; dy++) {
      for (let dx = 0; dx < rect.width; dx++) {
        const x = position.x + dx;
        const y = position.y + dy;
        // 範囲外は buildTopology が不正として弾く
        if (x < size && y < size) present[x + y * size] = 1;
      }
    }
    return { x: position.x, y: position.y, width: rect.width, height: rect.height };
  });
  return buildTopology({ width: size, height: size }, present, rects);
};

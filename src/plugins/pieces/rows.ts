// キャラの並びの書き換え (純関数)。ツール・メニューが store に書く前の計算をここに集める
import { PIECES_PER_BOARD_MAX } from "../../core/state/limits.ts";
import type { Piece, PieceRows } from "./def.ts";

/** 盤に置けるか (上限は盤ごと) */
export const canPlace = (rows: PieceRows, boardIndex: number): boolean =>
  (rows[boardIndex]?.length ?? 0) < PIECES_PER_BOARD_MAX;

/** 盤の末尾 (一番手前) にキャラを足す。上限なら同じ参照を返す */
export const placePiece = (rows: PieceRows, boardIndex: number, piece: Piece): PieceRows => {
  if (!canPlace(rows, boardIndex)) return rows;
  // 行が足りないときは空の盤で埋める (boardIndex より前の盤は空のまま)
  const next = Array.from({ length: Math.max(rows.length, boardIndex + 1) }, (_, i) => [
    ...(rows[i] ?? []),
  ]);
  next[boardIndex]!.push(piece);
  return next;
};

/** 盤の index 番目のキャラを取り除く。範囲外なら同じ参照を返す */
export const removePiece = (rows: PieceRows, boardIndex: number, index: number): PieceRows => {
  const pieces = rows[boardIndex];
  if (pieces === undefined || index < 0 || index >= pieces.length) return rows;
  return rows.map((row, i) => (i === boardIndex ? row.filter((_, j) => j !== index) : row));
};

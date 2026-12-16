import { PIECES_PER_BOARD_MAX } from "@any-bingo/contract/limits.ts";

import type { Piece, PieceRows } from "#/plugins/pieces/def.ts";

export const canPlace = (rows: PieceRows, boardIndex: number): boolean =>
  (rows[boardIndex]?.length ?? 0) < PIECES_PER_BOARD_MAX;

export const placePiece = (rows: PieceRows, boardIndex: number, piece: Piece): PieceRows => {
  if (!canPlace(rows, boardIndex)) return rows;
  return Array.from({ length: Math.max(rows.length, boardIndex + 1) }, (_, i) => [
    ...(rows[i] ?? []),
    ...(i === boardIndex ? [piece] : []),
  ]);
};

export const removePiece = (rows: PieceRows, boardIndex: number, index: number): PieceRows => {
  const pieces = rows[boardIndex];
  if (pieces === undefined || index < 0 || index >= pieces.length) return rows;
  return rows.map((row, i) => (i === boardIndex ? row.filter((_, j) => j !== index) : row));
};

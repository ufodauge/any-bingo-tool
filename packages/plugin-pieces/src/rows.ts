import { PIECES_PER_BOARD_MAX } from "@any-bingo/contract/limits.ts";

import type { Piece, PieceRows } from "#/state.ts";

export const canPlace = (rows: PieceRows, boardIndex: number): boolean =>
  (rows[boardIndex]?.length ?? 0) < PIECES_PER_BOARD_MAX;

const withBoardPieces = (
  rows: PieceRows,
  boardIndex: number,
  pieces: readonly Piece[],
): PieceRows =>
  Array.from({ length: Math.max(rows.length, boardIndex + 1) }, (_, i) =>
    i === boardIndex ? [...pieces] : (rows[i] ?? []),
  );

export const placePiece = (rows: PieceRows, boardIndex: number, piece: Piece): PieceRows =>
  canPlace(rows, boardIndex)
    ? withBoardPieces(rows, boardIndex, [...(rows[boardIndex] ?? []), piece])
    : rows;

export const removePiece = (rows: PieceRows, boardIndex: number, index: number): PieceRows => {
  const pieces = rows[boardIndex];
  if (pieces === undefined || index < 0 || index >= pieces.length) return rows;
  return withBoardPieces(
    rows,
    boardIndex,
    pieces.filter((_, j) => j !== index),
  );
};

export const isPieceAt = (rows: PieceRows, boardIndex: number, key: number): boolean =>
  rows[boardIndex]?.some((piece) => piece.key === key) ?? false;

export const relocatePieces = (
  rows: PieceRows,
  boardIndex: number,
  from: number,
  to: number,
): PieceRows =>
  isPieceAt(rows, boardIndex, from)
    ? withBoardPieces(
        rows,
        boardIndex,
        (rows[boardIndex] ?? []).map((piece) =>
          piece.key === from ? { ...piece, key: to } : piece,
        ),
      )
    : rows;

export const movePiece = (
  rows: PieceRows,
  boardIndex: number,
  index: number,
  key: number,
): PieceRows => {
  const piece = rows[boardIndex]?.[index];
  if (piece === undefined) return rows;
  return placePiece(removePiece(rows, boardIndex, index), boardIndex, { ...piece, key });
};

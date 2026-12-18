import { list, struct, uint, utf8, type Infer } from "@any-bingo/contract/codec/codec.ts";
import {
  BOARD_COUNT_MAX,
  COLORS_MAX,
  MARK_CELLS_MAX,
  PIECES_PER_BOARD_MAX,
  PIECE_ICON_MAX,
  PIECE_LABEL_BYTES_MAX,
} from "@any-bingo/contract/limits.ts";
import { resetsBoard, resetsEveryBoard, type SharedStateDecl } from "@any-bingo/contract/state.ts";

import { isPieceAt, relocatePieces } from "#/rows.ts";

const pieceCodec = struct({
  key: uint({ max: MARK_CELLS_MAX - 1 }),
  icon: uint({ max: PIECE_ICON_MAX }),
  color: uint({ max: COLORS_MAX }),
  label: utf8({ maxBytes: PIECE_LABEL_BYTES_MAX }),
});

const piecesCodec = list(list(pieceCodec, { max: PIECES_PER_BOARD_MAX }), {
  max: BOARD_COUNT_MAX,
  omitTrailing: (pieces) => pieces.length === 0,
});

export type Piece = Infer<typeof pieceCodec>;

export type PieceRows = Infer<typeof piecesCodec>;

export const piecesState: SharedStateDecl<PieceRows> = {
  codec: piecesCodec,
  lifetime: "round",
  coalesceRapidWrites: true,
  empty: () => [],
  reset: (rows, scope) =>
    resetsEveryBoard(scope) ? [] : rows.map((pieces, i) => (resetsBoard(scope, i) ? [] : pieces)),
  tileBound: {
    occupies: (rows, { boardIndex, key }) => isPieceAt(rows, boardIndex, key),
    relocate: (rows, { boardIndex, from, to }) => relocatePieces(rows, boardIndex, from, to),
  },
  remapPalette: (rows, remap) =>
    rows.map((pieces) =>
      pieces.map((piece) => (piece.color === 0 ? piece : { ...piece, color: remap(piece.color) })),
    ),
};

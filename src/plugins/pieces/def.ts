// セクション本体 (tag 22): ボードごとのキャラの列。並びがそのまま重なり順 (後に置いたものが手前)
//   key = 置いたタイルの anchor、icon = アイコンリソースの何番目か、color = 0 は色なし・1.. はパレットの添字 + 1
import { list, struct, uint, type Infer } from "@any-bingo/contract/codec/codec.ts";
import {
  BOARD_COUNT_MAX,
  COLORS_MAX,
  MARK_CELLS_MAX,
  PIECES_PER_BOARD_MAX,
  PIECE_ICON_MAX,
} from "@any-bingo/contract/limits.ts";

import type { PluginDef } from "#/core/plugin/definePlugin.ts";
import { piecesMessages } from "#/messages/plugins/pieces.ts";

const pieceCodec = struct({
  key: uint({ max: MARK_CELLS_MAX - 1 }),
  icon: uint({ max: PIECE_ICON_MAX }),
  color: uint({ max: COLORS_MAX }),
});

const piecesCodec = list(list(pieceCodec, { max: PIECES_PER_BOARD_MAX }), {
  max: BOARD_COUNT_MAX,
  omitTrailing: (pieces) => pieces.length === 0,
});

export type Piece = Infer<typeof pieceCodec>;

export type PieceRows = Infer<typeof piecesCodec>;

export const piecesDef: PluginDef<PieceRows> = {
  id: "pieces",
  tag: 22,
  label: piecesMessages.label,
  state: {
    codec: piecesCodec,
    empty: () => [],
    scope: "round",
    reset: (rows, boardIndex) =>
      boardIndex === undefined ? [] : rows.map((pieces, i) => (i === boardIndex ? [] : pieces)),
    remapPalette: (rows, map) =>
      rows.map((pieces) =>
        pieces.map((piece) => (piece.color === 0 ? piece : { ...piece, color: map(piece.color) })),
      ),
  },
};

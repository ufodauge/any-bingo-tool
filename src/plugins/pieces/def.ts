// セクション本体 (tag 22):
//   varint   ボード数。末尾の「キャラが 1 つも無い」ボードは書かない (読み込み側は足りない分を空として扱う)
//   ボードごとに
//     varint   キャラの数 (PIECES_PER_BOARD_MAX = 16 まで)
//     キャラごとに、置いた順に varint key, varint icon, varint color
//       key   = 置いたタイルの anchor (左上の単位マス id。MARK_CELLS_MAX 未満)
//       icon  = アイコンリソースの何番目か (PIECE_ICON_MAX まで)
//       color = 0 は色なし、1.. はパレットの添字 + 1 (COLORS_MAX まで)
//   並べ替えない。並びがそのまま重なり順 (後に置いたものが手前) になるため。同じタイルに何体でも置ける
//   ボード数・個数・各値が上の範囲を超える入力は不正として読み込みを失敗させる
//   (core がそのセクションだけ empty にして続ける)

import * as vb from "valibot";

import type { PluginDef } from "../../core/plugin/definePlugin.ts";
import {
  BOARD_COUNT_MAX,
  COLORS_MAX,
  MARK_CELLS_MAX,
  PIECES_PER_BOARD_MAX,
  PIECE_ICON_MAX,
} from "../../core/state/limits.ts";
import type { StateSpec } from "../../core/state/spec.ts";
import type { TileKey } from "../../core/topology/topology.ts";

export type Piece = {
  key: TileKey;
  icon: number;
  color: number;
};

export type PieceRows = Piece[][];

const intInRange = (max: number) =>
  vb.pipe(vb.number(), vb.safeInteger(), vb.minValue(0), vb.maxValue(max));

const pieceSchema = vb.object({
  key: intInRange(MARK_CELLS_MAX - 1),
  icon: intInRange(PIECE_ICON_MAX),
  color: intInRange(COLORS_MAX),
});

const assertPiece = (piece: Piece): void => {
  const text = `${piece.key}, ${piece.icon}, ${piece.color}`;
  if (!vb.is(pieceSchema, piece)) {
    throw new Error(`Piece out of range: ${text}`);
  }
};

const withoutTrailingEmptyBoards = (rows: PieceRows): PieceRows =>
  rows.slice(0, rows.findLastIndex((pieces) => pieces.length > 0) + 1);

const state: StateSpec<PieceRows> = {
  schema: vb.pipe(
    vb.array(vb.pipe(vb.array(pieceSchema), vb.maxLength(PIECES_PER_BOARD_MAX))),
    vb.maxLength(BOARD_COUNT_MAX),
  ),
  empty: () => [],
  encode: (rows, w) => {
    if (rows.length > BOARD_COUNT_MAX) {
      throw new Error("Too many boards");
    }
    const written = withoutTrailingEmptyBoards(rows);
    w.varint(written.length);
    for (const pieces of written) {
      if (pieces.length > PIECES_PER_BOARD_MAX) {
        throw new Error("Too many pieces");
      }
      w.varint(pieces.length);
      for (const { key, icon, color } of pieces) {
        assertPiece({ key, icon, color });
        w.varint(key);
        w.varint(icon);
        w.varint(color);
      }
    }
  },
  decode: (r) => {
    const boards = r.varint("pieces boards");
    if (boards > BOARD_COUNT_MAX) {
      throw new Error(`Too many boards: ${boards}`);
    }
    return Array.from({ length: boards }, () => {
      const count = r.varint("pieces count");
      if (count > PIECES_PER_BOARD_MAX) {
        throw new Error(`Too many pieces: ${count}`);
      }
      return Array.from({ length: count }, () => {
        const piece: Piece = {
          key: r.varint("piece key"),
          icon: r.varint("piece icon"),
          color: r.varint("piece color"),
        };
        assertPiece(piece);
        return piece;
      });
    });
  },
  scope: "round",
  reset: (rows, boardIndex) =>
    boardIndex === undefined ? [] : rows.map((pieces, i) => (i === boardIndex ? [] : pieces)),
  remapPalette: (rows, map) =>
    rows.map((pieces) =>
      pieces.map((piece) => (piece.color === 0 ? piece : { ...piece, color: map(piece.color) })),
    ),
};

export const piecesDef: PluginDef<PieceRows> = {
  id: "pieces",
  tag: 22,
  label: "キャラ",
  disabledByDefault: true,
  state,
};

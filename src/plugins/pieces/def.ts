// キャラ配置 (盤ごとのキャラの並び)
//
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
//
// codec に必要な定義だけを置く (node から読み込まれる)。画面に関わる寄与は index.tsx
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
  /** 置いたタイルの anchor */
  key: TileKey;
  /** アイコンリソースの何番目か */
  icon: number;
  /** 0 = 色なし、1.. = パレット番号 */
  color: number;
};

/** ボードごとのキャラ。置いた順 (後のものが手前) */
export type PieceRows = Piece[][];

const intInRange = (max: number) =>
  vb.pipe(vb.number(), vb.safeInteger(), vb.minValue(0), vb.maxValue(max));

const pieceSchema = vb.object({
  key: intInRange(MARK_CELLS_MAX - 1),
  icon: intInRange(PIECE_ICON_MAX),
  color: intInRange(COLORS_MAX),
});

const assertPiece = (piece: Piece): void => {
  // is の型ガードで false 側が never になるので、先に文字にしておく
  const text = `${piece.key}, ${piece.icon}, ${piece.color}`;
  if (!vb.is(pieceSchema, piece)) {
    throw new Error(`Piece out of range: ${text}`);
  }
};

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
    // 末尾の空のボードは書かない。全部取り除いた状態を empty と同じ表現にして、URL を太らせない
    let boards = rows.length;
    while (boards > 0 && rows[boards - 1]!.length === 0) boards--;
    w.varint(boards);
    for (let i = 0; i < boards; i++) {
      const pieces = rows[i]!;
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
    const rows: PieceRows = [];
    for (let i = 0; i < boards; i++) {
      const count = r.varint("pieces count");
      if (count > PIECES_PER_BOARD_MAX) {
        throw new Error(`Too many pieces: ${count}`);
      }
      const pieces: Piece[] = [];
      for (let j = 0; j < count; j++) {
        const piece: Piece = {
          key: r.varint("piece key"),
          icon: r.varint("piece icon"),
          color: r.varint("piece color"),
        };
        assertPiece(piece);
        pieces.push(piece);
      }
      rows.push(pieces);
    }
    return rows;
  },
  // ラウンドの記録 (今どこに誰がいるか)。シードを変えたら置き直す想定で、「塗りを残す」設定に従う
  scope: "round",
  reset: (rows, boardIndex) =>
    boardIndex === undefined ? [] : rows.map((pieces, i) => (i === boardIndex ? [] : pieces)),
  // 色が消えたら 0 (色なし) になり、それより後ろの色は番号が詰まる (map がそれを行う)
  remapPalette: (rows, map) =>
    rows.map((pieces) =>
      pieces.map((piece) => (piece.color === 0 ? piece : { ...piece, color: map(piece.color) })),
    ),
};

export const piecesDef: PluginDef<PieceRows> = {
  id: "pieces",
  tag: 22,
  label: "キャラ",
  state,
};

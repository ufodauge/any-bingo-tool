import { decodeFromBytes, encodeToBytes } from "@any-bingo/contract/codec/codec.ts";
import { paletteColor } from "@any-bingo/contract/color.ts";
import { PIECES_PER_BOARD_MAX, PIECE_LABEL_BYTES_MAX } from "@any-bingo/contract/limits.ts";
import { erasePlugin } from "@any-bingo/contract/plugin.ts";
import type { Tile } from "@any-bingo/contract/topology/topology.ts";
import { NO_INPUT } from "@any-bingo/contract/view.ts";
import { gridBoards } from "@any-bingo/engine/testing/boards.ts";
import { createHarness, iconsNamed } from "@any-bingo/engine/testing/harness.ts";
import { describe, expect, test } from "vite-plus/test";

import { badgeIdOf, pieceIndexOf } from "#/badge.ts";
import { piecesPlugin } from "#/plugin.ts";
import { canPlace, movePiece, placePiece, relabelPiece, removePiece } from "#/rows.ts";
import { piecesState, type Piece, type PieceRows } from "#/state.ts";

const PIECES_TAG = 22;
const piece = (key: number, icon = 0, color = 0, label = ""): Piece => ({
  key,
  icon,
  color,
  label,
});
const unitTile = (key: number): Tile => ({
  key,
  x: key % 3,
  y: Math.floor(key / 3),
  width: 1,
  height: 1,
});
const at = (boardIndex: number, key: number) => ({
  boardIndex,
  tile: unitTile(key),
  tileIndex: key,
});

const piecesContext = (rows: PieceRows, local = { icon: 0, color: 0 }, iconCount = 2) =>
  createHarness({
    plugins: [erasePlugin(piecesPlugin)],
    boards: gridBoards({ size: 3, count: 2 }),
    icons: iconsNamed(Array.from({ length: iconCount }, (_, i) => `icon ${i}`)),
    sections: { [PIECES_TAG]: rows },
    locals: { pieces: local },
  }).contextFor(piecesPlugin);

const setState = (rows: PieceRows) => [{ kind: "set-state", value: rows }];

describe("キャラの見た目", () => {
  const rows: PieceRows = [[piece(1, 0, 2), piece(2, 1), piece(1, 1, 1)], [piece(1, 0)]];
  const ctx = piecesContext(rows);

  test("このタイルのキャラを置いた順にバッジにする。色はパレット、画像はアイコン番号", () => {
    expect(piecesPlugin.decorateTile?.(ctx, at(0, 1))).toEqual({
      badges: [
        { id: "piece:0", resource: 0, ring: paletteColor(2) },
        { id: "piece:2", resource: 1, ring: paletteColor(1) },
      ],
    });
    expect(piecesPlugin.decorateTile?.(ctx, at(0, 2))).toEqual({
      badges: [{ id: "piece:1", resource: 1, ring: undefined }],
    });
  });

  test("盤ごとに別。いない・行が無いタイルは何もしない", () => {
    expect(piecesPlugin.decorateTile?.(ctx, at(1, 1))?.badges).toHaveLength(1);
    expect(piecesPlugin.decorateTile?.(ctx, at(0, 8))).toBeUndefined();
    expect(piecesPlugin.decorateTile?.(ctx, at(5, 1))).toBeUndefined();
  });

  test("アイコン番号がリソースの範囲外なら画像無し。パレットに無い色はリング無し", () => {
    const out = piecesContext([[piece(3, 5, 7)]]);
    expect(piecesPlugin.decorateTile?.(out, at(0, 3))?.badges).toEqual([
      { id: "piece:0", resource: undefined, ring: undefined },
    ]);
  });

  test("バッジの id から、列の何番目かを読み戻せる", () => {
    expect(pieceIndexOf(badgeIdOf(12))).toBe(12);
    expect(pieceIndexOf("piece:007")).toBe(7);
    expect(pieceIndexOf("x")).toBeUndefined();
  });
});

describe("キャラの並びの書き換え", () => {
  test("置くと盤の末尾に足し、他の盤は変えない。元の配列は書き換えない", () => {
    const rows: PieceRows = [[piece(0)]];
    const next = placePiece(rows, 1, piece(4));
    expect(next).toEqual([[piece(0)], [piece(4)]]);
    expect(rows).toEqual([[piece(0)]]);
    expect(placePiece(next, 0, piece(5))[0]).toEqual([piece(0), piece(5)]);
  });

  test("上限 16 個は盤ごと。超える分は置かない (同じ参照)", () => {
    let rows: PieceRows = [];
    for (let i = 0; i < PIECES_PER_BOARD_MAX; i++) rows = placePiece(rows, 0, piece(i % 3));
    expect(rows[0]).toHaveLength(16);
    expect(canPlace(rows, 0)).toBe(false);
    expect(placePiece(rows, 0, piece(0))).toBe(rows);
    expect(canPlace(rows, 1)).toBe(true);
    expect(placePiece(rows, 1, piece(0))[1]).toHaveLength(1);
  });

  test("取り除くと、残りの順序は保たれる。範囲外は何もしない", () => {
    const rows: PieceRows = [[piece(0), piece(1), piece(2)]];
    expect(removePiece(rows, 0, 1)).toEqual([[piece(0), piece(2)]]);
    expect(removePiece(rows, 0, 3)).toBe(rows);
    expect(removePiece(rows, 1, 0)).toBe(rows);
  });

  test("動かすと、キャラの場所だけが変わり、重なり順の一番手前 (列の末尾) になる", () => {
    const rows: PieceRows = [[piece(0, 1, 2), piece(1), piece(2)], [piece(5)]];
    expect(movePiece(rows, 0, 0, 7)).toEqual([[piece(1), piece(2), piece(7, 1, 2)], [piece(5)]]);
    expect(movePiece(rows, 0, 9, 7)).toBe(rows);
  });
});

describe("キャラを置く道具", () => {
  const place = piecesPlugin.tools?.find((tool) => tool.id === "place");

  test("バッジだけ、つかめる", () => {
    const ctx = piecesContext([[piece(0)]]);
    expect(
      place?.grabbable?.(ctx, { kind: "badge", boardIndex: 0, key: 0, badgeId: "piece:0" }),
    ).toBe(true);
    expect(place?.grabbable?.(ctx, { kind: "tile", boardIndex: 0, key: 0 })).toBe(false);
  });

  test("タイルを押すと、選んだアイコンと色のキャラを置く", () => {
    const ctx = piecesContext([[piece(0)]], { icon: 1, color: 2 });
    const step = place?.press?.(ctx, { kind: "tile", boardIndex: 0, key: 4 });
    expect(step?.ops).toEqual(setState([[piece(0), piece(4, 1, 2)]]));
    expect(step?.memo).toBeUndefined();
  });

  test("パレットの色数を超える色は色数に丸める。盤面に無いボードには置かない", () => {
    const ctx = piecesContext([], { icon: 0, color: 9 });
    expect(place?.press?.(ctx, { kind: "tile", boardIndex: 0, key: 1 }).ops).toEqual(
      setState([[piece(1, 0, 3)]]),
    );
    expect(place?.press?.(ctx, { kind: "tile", boardIndex: 4, key: 1 }).ops).toEqual([]);
  });

  test("上限まで置いたら、これ以上は置かない", () => {
    const full: PieceRows = [Array.from({ length: PIECES_PER_BOARD_MAX }, () => piece(0))];
    expect(
      place?.press?.(piecesContext(full), { kind: "tile", boardIndex: 0, key: 1 }).ops,
    ).toEqual([]);
  });

  test("バッジを押しただけでは何も変えず、押したキャラを memo に持つ", () => {
    const ctx = piecesContext([[piece(0), piece(1)]]);
    const step = place?.press?.(ctx, {
      kind: "badge",
      boardIndex: 0,
      key: 1,
      badgeId: badgeIdOf(1),
    });
    expect(step).toEqual({ ops: [], memo: { boardIndex: 0, index: 1 } });
  });

  test("バッジを押して、動かさずに同じマスで離したら外す", () => {
    const ctx = piecesContext([[piece(0), piece(1)]]);
    const grab = { boardIndex: 0, index: 1 };
    expect(place?.release?.(ctx, { kind: "tile", boardIndex: 0, key: 1 }, grab)).toEqual(
      setState([[piece(0)]]),
    );
    expect(
      place?.release?.(ctx, { kind: "badge", boardIndex: 0, key: 1, badgeId: badgeIdOf(1) }, grab),
    ).toEqual(setState([[piece(0)]]));
  });

  test("バッジを押して別のマスで離したら、そのキャラをそのマスへ動かし、一番手前にする", () => {
    const ctx = piecesContext([[piece(0, 1, 2), piece(1), piece(2)]]);
    const grab = { boardIndex: 0, index: 0 };
    const expected = setState([[piece(1), piece(2), piece(4, 1, 2)]]);
    expect(place?.release?.(ctx, { kind: "tile", boardIndex: 0, key: 4 }, grab)).toEqual(expected);
    expect(
      place?.release?.(ctx, { kind: "badge", boardIndex: 0, key: 4, badgeId: badgeIdOf(9) }, grab),
    ).toEqual(expected);
  });

  test("別の盤で離したとき・押したキャラが無くなったとき・memo が無いときは何もしない", () => {
    const ctx = piecesContext([[piece(0)]]);
    expect(
      place?.release?.(ctx, { kind: "tile", boardIndex: 1, key: 4 }, { boardIndex: 0, index: 0 }),
    ).toEqual([]);
    expect(
      place?.release?.(ctx, { kind: "tile", boardIndex: 0, key: 4 }, { boardIndex: 0, index: 3 }),
    ).toEqual([]);
    expect(place?.release?.(ctx, { kind: "tile", boardIndex: 0, key: 4 }, undefined)).toEqual([]);
  });

  test("タイルを押しただけ (memo なし) で離しても何もしない", () => {
    const ctx = piecesContext([[piece(0)]]);
    expect(place?.release?.(ctx, { kind: "tile", boardIndex: 0, key: 0 }, undefined)).toEqual([]);
  });

  test("アイコンと色の選択肢を出し、選ぶと端末の状態に書く", () => {
    const ctx = piecesContext([], { icon: 1, color: 2 }, 3);
    const [icons, colors] = place?.options?.(ctx) ?? [];
    expect(icons).toMatchObject({
      kind: "resource-choices",
      items: [0, 1, 2],
      selected: 1,
      ring: paletteColor(2),
      presentation: "popover",
    });
    expect(colors).toMatchObject({ kind: "swatches", shape: "ring", selected: 2 });
    expect(
      piecesPlugin.handleIntent?.(ctx, { kind: "choose-icon" }, { kind: "number", value: 0 }),
    ).toEqual([{ kind: "set-local", value: { icon: 0, color: 2 } }]);
    expect(
      piecesPlugin.handleIntent?.(ctx, { kind: "choose-color" }, { kind: "number", value: 0 }),
    ).toEqual([{ kind: "set-local", value: { icon: 1, color: 0 } }]);
    expect(piecesPlugin.handleIntent?.(ctx, { kind: "choose-icon" }, NO_INPUT)).toEqual([]);
  });
});

describe("キャラのマスのメニュー", () => {
  const rows: PieceRows = [[piece(1, 0, 2), piece(2), piece(1, 1)]];

  test("そのマスのキャラを外すボタンつきで並べ、最後に置くボタンを出す", () => {
    const section = piecesPlugin.views?.cellMenu?.(piecesContext(rows), at(0, 1));
    expect(section?.children).toMatchObject([
      {
        kind: "group",
        children: [
          {
            kind: "group",
            children: [
              { kind: "resource-image", resource: 0, ring: paletteColor(2) },
              {
                kind: "text-field",
                value: "",
                intent: { kind: "relabel", boardIndex: 0, index: 0 },
              },
              { kind: "button", icon: "x", intent: { kind: "remove", boardIndex: 0, index: 0 } },
            ],
          },
          { kind: "group" },
          {
            kind: "button",
            icon: "plus",
            intent: { kind: "place", boardIndex: 0, key: 1 },
            disabled: false,
          },
        ],
      },
    ]);
  });

  test("上限まで置いたら、置くボタンは押せない", () => {
    const full: PieceRows = [Array.from({ length: PIECES_PER_BOARD_MAX }, () => piece(0))];
    const section = piecesPlugin.views?.cellMenu?.(piecesContext(full), at(0, 1));
    expect(section?.children[0]).toMatchObject({ children: [{ kind: "button", disabled: true }] });
  });

  test("置く・外す意図で並びを書き換える", () => {
    const ctx = piecesContext(rows, { icon: 1, color: 0 });
    expect(
      piecesPlugin.handleIntent?.(ctx, { kind: "place", boardIndex: 0, key: 5 }, NO_INPUT),
    ).toEqual(setState([[...(rows[0] ?? []), piece(5, 1, 0)]]));
    expect(
      piecesPlugin.handleIntent?.(ctx, { kind: "remove", boardIndex: 0, index: 1 }, NO_INPUT),
    ).toEqual(setState([[piece(1, 0, 2), piece(1, 1)]]));
    expect(
      piecesPlugin.handleIntent?.(ctx, { kind: "remove", boardIndex: 0, index: 7 }, NO_INPUT),
    ).toEqual([]);
  });
});

describe("キャラの文字", () => {
  const labeled: PieceRows = [[piece(1, 0, 2, "ひとり"), piece(1, 1)]];

  test("文字はバッジの text になり、空の文字は出さない", () => {
    const badges = piecesPlugin.decorateTile?.(piecesContext(labeled), at(0, 1))?.badges;
    expect(badges?.map((badge) => badge.text)).toEqual(["ひとり", undefined]);
  });

  test("入力した文字をそのキャラに書く。同じ文字・範囲外は書かない", () => {
    const ctx = piecesContext(labeled);
    const relabel = (index: number, value: string) =>
      piecesPlugin.handleIntent?.(
        ctx,
        { kind: "relabel", boardIndex: 0, index },
        { kind: "text", value },
      );
    expect(relabel(1, "ふたり")).toEqual(
      setState([[piece(1, 0, 2, "ひとり"), piece(1, 1, 0, "ふたり")]]),
    );
    expect(relabel(0, "ひとり")).toEqual([]);
    expect(relabel(5, "x")).toEqual([]);
    expect(
      piecesPlugin.handleIntent?.(ctx, { kind: "relabel", boardIndex: 0, index: 0 }, NO_INPUT),
    ).toEqual([]);
  });

  test("長すぎる文字は上限のバイト数で切り、状態の codec に書ける", () => {
    const next = relabelPiece([[piece(0)]], 0, 0, "あ".repeat(40));
    const label = next[0]?.[0]?.label ?? "";
    expect(new TextEncoder().encode(label).length).toBeLessThanOrEqual(PIECE_LABEL_BYTES_MAX);
    expect(label.length).toBe(21);
    const bytes = Uint8Array.from(encodeToBytes(piecesState.codec, next));
    expect(decodeFromBytes(piecesState.codec, bytes)).toEqual(next);
  });

  test("動かしても文字はついてくる", () => {
    expect(movePiece([[piece(0, 1, 2, "あ")]], 0, 0, 5)).toEqual([[piece(5, 1, 2, "あ")]]);
  });

  test("置いたときの文字は空", () => {
    const step = piecesPlugin.tools?.[0]?.press?.(piecesContext([]), {
      kind: "tile",
      boardIndex: 0,
      key: 2,
    });
    expect(step?.ops).toEqual(setState([[piece(2)]]));
  });

  test("キャラの書き込みは、まとめずに 1 回ごと別の手にする", () => {
    expect(piecesState.coalesceRapidWrites).toBeUndefined();
  });
});

describe("マスに付くキャラ", () => {
  const tileBound = piecesState.tileBound;

  test("キャラがいるマスを、占められているマスとして答える", () => {
    const rows: PieceRows = [[piece(1)], [piece(2)]];
    expect(tileBound?.occupies(rows, { boardIndex: 0, key: 1 })).toBe(true);
    expect(tileBound?.occupies(rows, { boardIndex: 0, key: 2 })).toBe(false);
    expect(tileBound?.occupies(rows, { boardIndex: 1, key: 2 })).toBe(true);
    expect(tileBound?.occupies(rows, { boardIndex: 5, key: 2 })).toBe(false);
  });

  test("マスを動かすと、そのマスのキャラが全員、順番と文字を保ったまま先へ移る", () => {
    const rows: PieceRows = [[piece(1, 0, 1, "あ"), piece(2), piece(1, 1, 0, "い")], [piece(1)]];
    expect(tileBound?.relocate(rows, { boardIndex: 0, from: 1, to: 6 })).toEqual([
      [piece(6, 0, 1, "あ"), piece(2), piece(6, 1, 0, "い")],
      [piece(1)],
    ]);
  });

  test("元にキャラがいなければ、同じ参照を返す", () => {
    const rows: PieceRows = [[piece(2)]];
    expect(tileBound?.relocate(rows, { boardIndex: 0, from: 1, to: 6 })).toBe(rows);
  });
});

describe("キャラの状態", () => {
  test("色の削除: 消した色は 0 (色なし)、後ろの色は番号を詰める、色なしは 0 のまま", () => {
    const remap = (n: number) => (n === 2 ? 0 : n > 2 ? n - 1 : n);
    const rows: PieceRows = [[piece(0, 4, 1), piece(1, 5, 2), piece(2, 6, 3), piece(3, 7, 0)]];
    expect(piecesState.remapPalette?.(rows, remap)).toEqual([
      [piece(0, 4, 1), piece(1, 5, 0), piece(2, 6, 2), piece(3, 7, 0)],
    ]);
  });

  test("全ボードのリセットで消え、指定ボードのリセットはそのボードだけ消える", () => {
    const rows: PieceRows = [[piece(1)], [piece(2)]];
    expect(piecesState.reset?.(rows, { kind: "all" })).toEqual([]);
    expect(piecesState.reset?.(rows, { kind: "board", index: 1 })).toEqual([[piece(1)], []]);
  });

  test("空のときは書かない形で、キャラの並びは round で消える", () => {
    expect(piecesState.empty()).toEqual([]);
    expect(piecesState.lifetime).toBe("round");
  });
});

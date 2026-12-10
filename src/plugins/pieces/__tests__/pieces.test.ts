import { describe, expect, test, vi } from "vite-plus/test";

import { codecPlugins, gameStatusCodec } from "../../../app/codecRegistry";
import type { TileContext } from "../../../core/plugin/definePlugin";
import { COLORS_MAX, PIECES_PER_BOARD_MAX } from "../../../core/state/limits";
import { createDefaultGameStatus } from "../../../core/state/status";
import { removePaletteColor, resetSections } from "../../../core/state/transitions";
import type { Tile } from "../../../core/topology/topology";
import { SplitMix64 } from "../../../libs/random";
import { decoratePieces } from "../decorate";
import { piecesDef, type Piece, type PieceRows } from "../def";
import { canPlace, placePiece, removePiece } from "../rows";

const spec = piecesDef.state!;
const tag = piecesDef.tag!;

const piece = (key: number, icon = 0, color = 0): Piece => ({ key, icon, color });

const tile = (key: number): Tile => ({ key, x: key, y: 0, width: 1, height: 1 });
const ctx = (boardIndex: number, key: number, iconUrls: string[] = ["/a", "/b"]): TileContext => ({
  boardIndex,
  tile: tile(key),
  tileIndex: key,
  palette: ["#ff0000", "#00ff00"],
  iconUrls,
  get: () => undefined as never,
});
const base = { background: "var(--color-base-100)", content: { kind: "icon" } } as const;

describe("decoratePieces", () => {
  const rows: PieceRows = [[piece(1, 0, 2), piece(2, 1), piece(1, 1, 1)], [piece(1, 0)]];

  test("このタイルのキャラを置いた順にバッジにする。色はパレット、画像はアイコン番号", () => {
    const out = decoratePieces(base, ctx(0, 1), rows);
    expect(out.badges).toEqual([
      { id: "piece:0", imageUrl: "/a", ringColor: "#00ff00" },
      { id: "piece:2", imageUrl: "/b", ringColor: "#ff0000" },
    ]);
    expect(out.background).toBe(base.background);
    expect(out.content).toBe(base.content);
    expect(decoratePieces(base, ctx(0, 2), rows).badges).toEqual([
      { id: "piece:1", imageUrl: "/b", ringColor: undefined },
    ]);
  });

  test("盤ごとに別。いない・行が無いタイルはそのまま", () => {
    expect(decoratePieces(base, ctx(1, 1), rows).badges).toHaveLength(1);
    expect(decoratePieces(base, ctx(0, 9), rows)).toBe(base);
    expect(decoratePieces(base, ctx(5, 1), rows)).toBe(base);
  });

  test("アイコン番号がリソースの範囲外なら画像無し (「?」)。パレットに無い色はリング無し", () => {
    const out = decoratePieces(base, ctx(0, 3, ["/a"]), [[piece(3, 5, 7)]]);
    expect(out.badges).toEqual([{ id: "piece:0", imageUrl: undefined, ringColor: undefined }]);
    expect(decoratePieces(base, ctx(0, 3, []), [[piece(3, 0)]]).badges?.[0]?.imageUrl).toBe(
      undefined,
    );
  });

  test("伏せた見た目でもバッジは付く", () => {
    const concealed = { ...base, content: { kind: "concealed", label: "7" } } as const;
    const out = decoratePieces(concealed, ctx(0, 2), rows);
    expect(out.badges).toHaveLength(1);
    expect(out.content).toBe(concealed.content);
  });

  test("前のプラグインのバッジは残して後ろに足す", () => {
    const withBadge = { ...base, badges: [{ id: "x" }] };
    const out = decoratePieces(withBadge, ctx(0, 2), rows);
    expect(out.badges?.map((b) => b.id)).toEqual(["x", "piece:1"]);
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
});

describe("キャラの状態", () => {
  test("tag は 22、scope は round", () => {
    expect(tag).toBe(22);
    expect(spec.scope).toBe("round");
  });

  const roundTrip = (rows: PieceRows) => {
    const status = createDefaultGameStatus(1);
    status.core.palette = Array.from({ length: COLORS_MAX }, () => "#123456");
    status.sections[tag] = rows;
    return gameStatusCodec.decode(gameStatusCodec.encode(status)).sections[tag];
  };

  test("codec の往復 (ランダムな状態を URL の全体で。並びは保たれる)", () => {
    const rng = new SplitMix64(22);
    for (let n = 0; n < 200; n++) {
      const rows: PieceRows = Array.from({ length: rng.nextInt(1, 3) }, () =>
        Array.from({ length: rng.nextInt(0, PIECES_PER_BOARD_MAX + 1) }, () =>
          piece(rng.nextInt(0, 81), rng.nextInt(0, 200), rng.nextInt(0, COLORS_MAX + 1)),
        ),
      );
      while (rows.length > 0 && rows.at(-1)!.length === 0) rows.pop();
      expect(roundTrip(rows) ?? [], `case ${n}`).toEqual(rows);
    }
  });

  test("空・末尾の空の盤は書かず、途中の空の盤は残す", () => {
    expect(roundTrip([])).toBeUndefined();
    expect(roundTrip([[piece(1)], []])).toEqual([[piece(1)]]);
    expect(roundTrip([[], [piece(1, 2, 3)]])).toEqual([[], [piece(1, 2, 3)]]);
  });

  test("書き込みで上限を超える・範囲外の値は throw", () => {
    const encode = (rows: PieceRows) => {
      const status = createDefaultGameStatus(1);
      status.sections[tag] = rows;
      return gameStatusCodec.encode(status);
    };
    expect(() =>
      encode([Array.from({ length: PIECES_PER_BOARD_MAX + 1 }, () => piece(0))]),
    ).toThrow();
    expect(() => encode([[piece(0, 0, COLORS_MAX + 1)]])).toThrow();
  });

  test("読み込みで 17 個以上の盤は不正で、このセクションだけが空になる", () => {
    const status = createDefaultGameStatus(1);
    status.core.palette = ["#111111"];
    status.sections[tag] = [[piece(1, 2, 1)]];
    status.sections[20] = [[1, 0, 0]];
    const bytes = gameStatusCodec.encode(status);
    // 本体は [boards=1, count=1, key, icon, color]。個数を 17 に書き換える
    const index = bytes.findIndex((b, i) => b === 22 && bytes[i + 1] === 5 && bytes[i + 2] === 1);
    expect(index).toBeGreaterThan(0);
    const broken = Uint8Array.from(bytes);
    broken[index + 3] = PIECES_PER_BOARD_MAX + 1;
    vi.spyOn(console, "error").mockImplementation(() => {});
    const decoded = gameStatusCodec.decode(broken);
    // 壊れたセクションは読み込まれず、無い tag と同じ (empty) 扱いになる
    expect(decoded.sections[tag]).toBeUndefined();
    expect(decoded.sections[20]).toEqual([[1, 0, 0]]);
  });

  test("色の削除: 消した色は 0 (色なし)、後ろの色は番号を詰める、色なしは 0 のまま", () => {
    const status = createDefaultGameStatus(1);
    status.core.palette = ["#111111", "#222222", "#333333"];
    status.sections[tag] = [[piece(0, 4, 1), piece(1, 5, 2), piece(2, 6, 3), piece(3, 7, 0)]];
    const out = removePaletteColor(status, 1, codecPlugins);
    expect(out.core.palette).toEqual(["#111111", "#333333"]);
    expect(out.sections[tag]).toEqual([
      [piece(0, 4, 1), piece(1, 5, 0), piece(2, 6, 2), piece(3, 7, 0)],
    ]);
  });
});

describe("リセット (round)", () => {
  const filled = () => {
    const status = createDefaultGameStatus(1);
    status.sections[tag] = [[piece(1)], [piece(2)]];
    return status;
  };

  test("シード変更で消える (どちらのレイアウトでも)", () => {
    for (const layoutSeedDependent of [false, true]) {
      const out = resetSections(filled(), { kind: "reseed", layoutSeedDependent }, codecPlugins);
      expect(out.sections[tag]).toEqual([]);
    }
  });

  test("ボードを指定したシード変更は、そのボードだけ消える", () => {
    const out = resetSections(
      filled(),
      { kind: "reseed", boardIndex: 1, layoutSeedDependent: false },
      codecPlugins,
    );
    expect(out.sections[tag]).toEqual([[piece(1)], []]);
  });

  test("keepRoundOnReseed ならシード変更で残る", () => {
    const status = filled();
    status.core.keepRoundOnReseed = true;
    const out = resetSections(status, { kind: "reseed", layoutSeedDependent: false }, codecPlugins);
    expect(out.sections[tag]).toEqual(status.sections[tag]);
  });

  test("盤サイズ・レイアウトの変更では (keep でも) 消える", () => {
    const status = filled();
    status.core.keepRoundOnReseed = true;
    expect(resetSections(status, { kind: "layout" }, codecPlugins).sections[tag]).toEqual([]);
  });
});

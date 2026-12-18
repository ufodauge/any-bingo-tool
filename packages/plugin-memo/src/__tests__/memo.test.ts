import { decodeFromBytes, encodeToBytes } from "@any-bingo/contract/codec/codec.ts";
import { MEMO_BYTES_MAX } from "@any-bingo/contract/limits.ts";
import { erasePlugin } from "@any-bingo/contract/plugin.ts";
import type { Tile } from "@any-bingo/contract/topology/topology.ts";
import { NO_INPUT } from "@any-bingo/contract/view.ts";
import { gridBoards } from "@any-bingo/engine/testing/boards.ts";
import { createHarness } from "@any-bingo/engine/testing/harness.ts";
import { describe, expect, test } from "vite-plus/test";

import { memoPlugin } from "#/plugin.ts";
import { relocateNote, writeNote } from "#/rows.ts";
import { memoState, type NoteRows } from "#/state.ts";

const MEMO_TAG = memoPlugin.tag!;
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

const memoContext = (rows: NoteRows) =>
  createHarness({
    plugins: [erasePlugin(memoPlugin)],
    boards: gridBoards({ size: 3, count: 2 }),
    sections: { [MEMO_TAG]: rows },
  }).contextFor(memoPlugin);

const setState = (rows: NoteRows) => [{ kind: "set-state", value: rows }];

const write = (rows: NoteRows, boardIndex: number, key: number, value: string) =>
  memoPlugin.handleIntent?.(
    memoContext(rows),
    { kind: "write", boardIndex, key },
    { kind: "text", value },
  );

describe("メモの見た目", () => {
  const ctx = memoContext([[{ key: 1, text: "ひとり\nふたり" }], []]);

  test("そのマスのメモを、改行を保ったまま note にする", () => {
    expect(memoPlugin.decorateTile?.(ctx, at(0, 1))).toEqual({ note: "ひとり\nふたり" });
  });

  test("メモのないマス・別の盤面・行が無い盤面は何もしない", () => {
    expect(memoPlugin.decorateTile?.(ctx, at(0, 2))).toBeUndefined();
    expect(memoPlugin.decorateTile?.(ctx, at(1, 1))).toBeUndefined();
    expect(memoPlugin.decorateTile?.(ctx, at(5, 1))).toBeUndefined();
  });
});

describe("メモのマスのメニュー", () => {
  test("そのマスのメモを入れた複数行の入力欄を 1 つ出す", () => {
    const ctx = memoContext([[{ key: 1, text: "あ\nい" }]]);
    expect(memoPlugin.views?.cellMenu?.(ctx, at(0, 1))?.children).toMatchObject([
      {
        kind: "text-field",
        value: "あ\nい",
        multiline: true,
        intent: { kind: "write", boardIndex: 0, key: 1 },
      },
    ]);
  });
});

describe("メモの書き込み", () => {
  test("入力した文字をそのマスに書く", () => {
    expect(write([], 0, 4, "あ\nい")).toEqual(setState([[{ key: 4, text: "あ\nい" }]]));
  });

  test("同じ文字は書かない。入力の種類が違うときも書かない", () => {
    expect(write([[{ key: 4, text: "あ" }]], 0, 4, "あ")).toEqual([]);
    expect(
      memoPlugin.handleIntent?.(
        memoContext([]),
        { kind: "write", boardIndex: 0, key: 4 },
        NO_INPUT,
      ),
    ).toEqual([]);
  });

  test("空にするとそのマスのメモを消す", () => {
    expect(
      write(
        [
          [
            { key: 4, text: "あ" },
            { key: 6, text: "い" },
          ],
        ],
        0,
        4,
        "",
      ),
    ).toEqual(setState([[{ key: 6, text: "い" }]]));
  });

  test("マスの順に並べ、盤面ごとに別に持つ", () => {
    const next = writeNote(writeNote([], 1, 5, "x"), 1, 2, "y");
    expect(next).toEqual([
      [],
      [
        { key: 2, text: "y" },
        { key: 5, text: "x" },
      ],
    ]);
  });

  test("長すぎる文字は上限のバイト数で切り、状態の codec に書ける", () => {
    const next = writeNote([], 0, 0, `あ\n${"い".repeat(60)}`);
    const text = next[0]?.[0]?.text ?? "";
    expect(new TextEncoder().encode(text).length).toBeLessThanOrEqual(MEMO_BYTES_MAX);
    const bytes = Uint8Array.from(encodeToBytes(memoState.codec, next));
    expect(decodeFromBytes(memoState.codec, bytes)).toEqual(next);
  });

  test("改行を含む文字が codec で往復する", () => {
    const rows: NoteRows = [[{ key: 3, text: "a\n\nb\n" }], [{ key: 80, text: "z" }]];
    const bytes = Uint8Array.from(encodeToBytes(memoState.codec, rows));
    expect(decodeFromBytes(memoState.codec, bytes)).toEqual([...rows]);
  });

  test("書き込みは、まとめずに 1 回ごと別の手にする", () => {
    expect(memoState.coalesceRapidWrites).toBeUndefined();
  });
});

describe("マスに付くメモ", () => {
  const tileBound = memoState.tileBound;
  const rows: NoteRows = [[{ key: 1, text: "あ" }], [{ key: 2, text: "い" }]];

  test("メモのあるマスを、占められているマスとして答える", () => {
    expect(tileBound?.occupies(rows, { boardIndex: 0, key: 1 })).toBe(true);
    expect(tileBound?.occupies(rows, { boardIndex: 0, key: 2 })).toBe(false);
    expect(tileBound?.occupies(rows, { boardIndex: 1, key: 2 })).toBe(true);
    expect(tileBound?.occupies(rows, { boardIndex: 5, key: 2 })).toBe(false);
  });

  test("マスを動かすと、そのマスのメモが先へ移る", () => {
    expect(tileBound?.relocate(rows, { boardIndex: 0, from: 1, to: 6 })).toEqual([
      [{ key: 6, text: "あ" }],
      [{ key: 2, text: "い" }],
    ]);
  });

  test("元にメモがなければ、同じ参照を返す", () => {
    expect(relocateNote(rows, 0, 3, 6)).toBe(rows);
  });
});

describe("メモのリセット", () => {
  test("全部のリセットで空になる", () => {
    expect(memoState.reset?.([[{ key: 1, text: "あ" }]], { kind: "all" })).toEqual([]);
  });
});

import { keyedRowsState, type KeyedRows } from "@any-bingo/contract/keyed.ts";
import { definePlugin, erasePlugin } from "@any-bingo/contract/plugin.ts";
import { gridBoards } from "@any-bingo/engine/testing/boards.ts";
import { createHarness } from "@any-bingo/engine/testing/harness.ts";
import { describe, expect, test } from "vite-plus/test";

import { moveTilesLocal } from "#/grab.ts";
import { moveTilesPlugin } from "#/plugin.ts";

const BOUND_TAG = 40;
const SIZE = 3;

const holder = erasePlugin(
  definePlugin<{ readonly state: KeyedRows }>({
    id: "holder",
    tag: BOUND_TAG,
    label: "holder",
    icon: "hash",
    state: keyedRowsState({
      keySpace: "tile",
      lifetime: "round",
      valueMax: 8,
      movesWithTile: true,
    }),
  }),
);

const row = (values: Record<number, number>): number[] =>
  Array.from({ length: SIZE * SIZE }, (_, key) => values[key] ?? 0);

const contextOf = (rows: number[][], grab: { boardIndex: number; key: number } | null = null) =>
  createHarness({
    plugins: [holder, erasePlugin(moveTilesPlugin)],
    boards: gridBoards({ size: SIZE, count: 2 }),
    sections: { [BOUND_TAG]: rows },
    locals: { "move-tiles": { grab } },
  }).contextFor(moveTilesPlugin);

const move = moveTilesPlugin.tools![0]!;
const tile = (key: number, boardIndex = 0) => ({ kind: "tile", boardIndex, key }) as const;
const grab = (key: number, boardIndex = 0) => ({ boardIndex, key });
const setLocal = (value: unknown) => ({ kind: "set-local", value });

describe("宣言", () => {
  test("1 マスずつのマスと、中身なしの盤面を前提にする", () => {
    expect(moveTilesPlugin.conditions).toEqual([
      { kind: "unit-cells" },
      { kind: "empty-contents" },
    ]);
  });

  test("状態を持たない", () => {
    expect(moveTilesPlugin.state).toBeUndefined();
  });
});

describe("つかむ", () => {
  test("占められたマスを押すと、そのマスをつかむ", () => {
    const step = move.press?.(contextOf([row({ 4: 1 })]), tile(4));
    expect(step).toEqual({ ops: [setLocal({ grab: grab(4) })], memo: grab(4) });
  });

  test("空いたマスを押しても、何もつかまない", () => {
    const step = move.press?.(contextOf([row({ 4: 1 })]), tile(5));
    expect(step).toEqual({ ops: [], memo: undefined });
  });

  test("前につかんだ印が残っているときは、空いたマスを押すと消す", () => {
    const step = move.press?.(contextOf([row({ 4: 1 })], grab(4)), tile(5));
    expect(step).toEqual({ ops: [setLocal({ grab: null })], memo: undefined });
  });
});

describe("つかめるか", () => {
  const ctx = contextOf([row({ 4: 1 })]);

  test("占められたマスだけ、つかめる", () => {
    expect(move.grabbable?.(ctx, tile(4))).toBe(true);
    expect(move.grabbable?.(ctx, tile(5))).toBe(false);
    expect(move.grabbable?.(ctx, { kind: "edge", boardIndex: 0, edge: 0 })).toBe(false);
  });
});

describe("離す", () => {
  const rows = [row({ 4: 1 })];

  test("同じ盤面の空いたマスで離すと、マスを動かし、つかんだ印を消す", () => {
    expect(move.release?.(contextOf(rows, grab(4)), tile(7), grab(4))).toEqual([
      setLocal({ grab: null }),
      { kind: "relocate-tile", boardIndex: 0, from: 4, to: 7 },
    ]);
  });

  test("占められたマスで離したら、動かさない", () => {
    const ctx = contextOf([row({ 4: 1, 7: 2 })], grab(4));
    expect(move.release?.(ctx, tile(7), grab(4))).toEqual([setLocal({ grab: null })]);
  });

  test("同じマスで離したら、何もしない", () => {
    expect(move.release?.(contextOf(rows), tile(4), grab(4))).toEqual([]);
  });

  test("別の盤面で離したら、動かさない", () => {
    expect(move.release?.(contextOf(rows, grab(4)), tile(7, 1), grab(4))).toEqual([
      setLocal({ grab: null }),
    ]);
  });

  test("何もつかんでいないときは、何もしない", () => {
    expect(move.release?.(contextOf(rows), tile(7), undefined)).toEqual([]);
  });
});

describe("候補の印", () => {
  const rows = [row({ 4: 1, 5: 1 }), row({ 4: 1 })];
  const marksOf = (grabbed: ReturnType<typeof grab> | null, boardIndex: number, key: number) =>
    moveTilesPlugin.decorateTile?.(contextOf(rows, grabbed), {
      boardIndex,
      tile: { key, x: key % SIZE, y: Math.floor(key / SIZE), width: 1, height: 1 },
      tileIndex: key,
    });

  test("つかんでいる間、同じ盤面の空いたマスに候補の印を出す", () => {
    expect(marksOf(grab(4), 0, 0)).toEqual({ marks: ["candidate"] });
    expect(marksOf(grab(4), 0, 5)).toBeUndefined();
    expect(marksOf(grab(4), 0, 4)).toBeUndefined();
    expect(marksOf(grab(4), 1, 0)).toBeUndefined();
  });

  test("つかんでいないときと、つかんだマスが空になっているときは、印を出さない", () => {
    expect(marksOf(null, 0, 0)).toBeUndefined();
    expect(marksOf(grab(2), 0, 0)).toBeUndefined();
  });
});

describe("端末の状態", () => {
  test("つかんだマスの形だけを受け付ける", () => {
    expect(moveTilesLocal.accept({ grab: null })).toEqual({ grab: null });
    expect(moveTilesLocal.accept({ grab: { boardIndex: 1, key: 3 } })).toEqual({
      grab: { boardIndex: 1, key: 3 },
    });
    expect(moveTilesLocal.accept({ grab: { boardIndex: -1, key: 3 } })).toBeUndefined();
    expect(moveTilesLocal.accept({})).toBeUndefined();
    expect(moveTilesLocal.accept(null)).toBeUndefined();
  });
});

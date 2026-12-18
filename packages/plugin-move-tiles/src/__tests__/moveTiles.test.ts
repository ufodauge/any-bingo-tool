import { decodeFromBytes, encodeToBytes } from "@any-bingo/contract/codec/codec.ts";
import { keyedRowsState, type KeyedRows } from "@any-bingo/contract/keyed.ts";
import { definePlugin, erasePlugin } from "@any-bingo/contract/plugin.ts";
import { gridBoards } from "@any-bingo/engine/testing/boards.ts";
import { createHarness } from "@any-bingo/engine/testing/harness.ts";
import { describe, expect, test } from "vite-plus/test";

import { keptFeaturesState, withCarried } from "#/kept.ts";
import { moveTilesMessages } from "#/messages.ts";
import { moveTilesPlugin } from "#/plugin.ts";

const BOUND_TAG = 40;
const OTHER_TAG = 41;
const MOVE_TILES_TAG = 24;
const SIZE = 3;

const holderOf = (id: string, tag: number) =>
  erasePlugin(
    definePlugin<{ readonly state: KeyedRows }>({
      id,
      tag,
      label: id,
      icon: "hash",
      state: keyedRowsState({
        keySpace: "tile",
        lifetime: "round",
        valueMax: 8,
        movesWithTile: true,
      }),
    }),
  );

const holder = holderOf("holder", BOUND_TAG);
const otherHolder = holderOf("other-holder", OTHER_TAG);

const row = (values: Record<number, number>): number[] =>
  Array.from({ length: SIZE * SIZE }, (_, key) => values[key] ?? 0);

const contextOf = (
  rows: number[][],
  { kept = [], otherRows = [] }: { kept?: number[]; otherRows?: number[][] } = {},
) =>
  createHarness({
    plugins: [holder, otherHolder, erasePlugin(moveTilesPlugin)],
    boards: gridBoards({ size: SIZE, count: 2 }),
    sections: { [BOUND_TAG]: rows, [OTHER_TAG]: otherRows, [MOVE_TILES_TAG]: kept },
  }).contextFor(moveTilesPlugin);

const move = moveTilesPlugin.tools![0]!;
const tile = (key: number, boardIndex = 0) => ({ kind: "tile", boardIndex, key }) as const;
const grab = (key: number, boardIndex = 0) => ({ boardIndex, key });
const relocate = (from: number, to: number, features: number[], boardIndex = 0) => ({
  kind: "relocate-tile",
  boardIndex,
  from,
  to,
  features,
});

describe("宣言", () => {
  test("1 マスずつのマスと、中身なしの盤面を前提にする", () => {
    expect(moveTilesPlugin.conditions).toEqual([
      { kind: "unit-cells" },
      { kind: "empty-contents" },
    ]);
  });

  test("残す機能の tag の並びを、URL に入る共有の状態として持つ", () => {
    expect(moveTilesPlugin.tag).toBe(MOVE_TILES_TAG);
    expect(moveTilesPlugin.state?.empty()).toEqual([]);
    expect(moveTilesPlugin.state?.lifetime).toBe("persistent");
  });

  test("端末の状態を持たない", () => {
    expect(moveTilesPlugin.local).toBeUndefined();
    expect("decorateTile" in moveTilesPlugin).toBe(false);
  });
});

describe("つかむ", () => {
  test("占められたマスを押すと、何も書き換えずに、そのマスをつかんだ印を返す", () => {
    const step = move.press?.(contextOf([row({ 4: 1 })]), tile(4));
    expect(step).toEqual({ ops: [], memo: grab(4) });
  });

  test("空いたマスを押しても、何もつかまない", () => {
    const step = move.press?.(contextOf([row({ 4: 1 })]), tile(5));
    expect(step).toEqual({ ops: [], memo: undefined });
  });
});

describe("つかめるか", () => {
  const ctx = contextOf([row({ 4: 1 })]);

  test("占められたマスだけ、つかめる", () => {
    expect(move.grabbable?.(ctx, tile(4))).toBe(true);
    expect(move.grabbable?.(ctx, tile(5))).toBe(false);
    expect(move.grabbable?.(ctx, { kind: "edge", boardIndex: 0, edge: 0 })).toBe(false);
  });

  test("つかんだ姿は、動かす機能の層だけのマスにする", () => {
    expect(move.ghost?.(ctx, tile(4))).toEqual({ kind: "tile", features: [BOUND_TAG, OTHER_TAG] });
    expect(move.ghost?.(contextOf([], { kept: [BOUND_TAG] }), tile(4))).toEqual({
      kind: "tile",
      features: [OTHER_TAG],
    });
  });
});

describe("離す", () => {
  const rows = [row({ 4: 1 })];
  const everyone = [BOUND_TAG, OTHER_TAG];

  test("同じ盤面の空いたマスで離すと、マスを動かす", () => {
    expect(move.release?.(contextOf(rows), tile(7), grab(4))).toEqual([relocate(4, 7, everyone)]);
  });

  test("占められたマスで離したら、動かさない", () => {
    expect(move.release?.(contextOf([row({ 4: 1, 7: 2 })]), tile(7), grab(4))).toEqual([]);
  });

  test("同じマスで離したら、何もしない", () => {
    expect(move.release?.(contextOf(rows), tile(4), grab(4))).toEqual([]);
  });

  test("別の盤面で離したら、動かさない", () => {
    expect(move.release?.(contextOf(rows), tile(7, 1), grab(4))).toEqual([]);
  });

  test("何もつかんでいないときは、何もしない", () => {
    expect(move.release?.(contextOf(rows), tile(7), undefined)).toEqual([]);
  });
});

describe("落とせるか", () => {
  const ctx = contextOf([row({ 4: 1, 5: 1 })]);

  test("同じ盤面の空いたマスにだけ、落とせる", () => {
    expect(move.droppable?.(ctx, tile(0), grab(4))).toBe(true);
    expect(move.droppable?.(ctx, tile(5), grab(4))).toBe(false);
    expect(move.droppable?.(ctx, tile(4), grab(4))).toBe(false);
    expect(move.droppable?.(ctx, tile(0, 1), grab(4))).toBe(false);
    expect(move.droppable?.(ctx, tile(0), undefined)).toBe(false);
  });
});

describe("動かすものの選択", () => {
  const both = [row({ 4: 1 })];

  test("何も残さない既定では、マスに付く全ての機能を動かす", () => {
    expect(move.release?.(contextOf(both), tile(7), grab(4))).toEqual([
      relocate(4, 7, [BOUND_TAG, OTHER_TAG]),
    ]);
  });

  test("残す機能は、動かす機能に入れない", () => {
    const ctx = contextOf(both, { kept: [OTHER_TAG] });
    expect(move.release?.(ctx, tile(7), grab(4))).toEqual([relocate(4, 7, [BOUND_TAG])]);
  });

  test("元のマスが、動かす機能のどれにも占められていないなら、つかめない", () => {
    const ctx = contextOf([], { kept: [OTHER_TAG], otherRows: [row({ 4: 1 })] });
    expect(move.grabbable?.(ctx, tile(4))).toBe(false);
    expect(move.press?.(ctx, tile(4))).toEqual({ ops: [], memo: undefined });
  });

  test("先を占めているのが残す機能だけなら、動かせる", () => {
    const ctx = contextOf(both, { kept: [OTHER_TAG], otherRows: [row({ 7: 1 })] });
    expect(move.release?.(ctx, tile(7), grab(4))).toEqual([relocate(4, 7, [BOUND_TAG])]);
    expect(move.droppable?.(ctx, tile(7), grab(4))).toBe(true);
  });

  test("先を占めているのが動かす機能なら、動かせない", () => {
    const ctx = contextOf(both, { otherRows: [row({ 7: 1 })] });
    expect(move.release?.(ctx, tile(7), grab(4))).toEqual([]);
    expect(move.droppable?.(ctx, tile(7), grab(4))).toBe(false);
  });
});

describe("設定", () => {
  const nodes = (kept: number[]) =>
    moveTilesPlugin.views?.settings?.render(contextOf([], { kept }));

  test("マスに付く機能を、アイコンと名前のトグルで並べ、残す機能は押されていない", () => {
    expect(nodes([OTHER_TAG])).toEqual([
      {
        kind: "group",
        label: moveTilesMessages.carried,
        arrangement: "wrap",
        children: [
          {
            kind: "toggle",
            icon: "hash",
            label: "holder",
            pressed: true,
            intent: { kind: "carry", tag: BOUND_TAG },
          },
          {
            kind: "toggle",
            icon: "hash",
            label: "other-holder",
            pressed: false,
            intent: { kind: "carry", tag: OTHER_TAG },
          },
        ],
      },
    ]);
  });

  test("動かさないにすると残す機能に足し、動かすに戻すと外す", () => {
    const intent = { kind: "carry", tag: OTHER_TAG } as const;
    const handle = (kept: number[], value: boolean) =>
      moveTilesPlugin.handleIntent?.(contextOf([], { kept }), intent, { kind: "boolean", value });
    expect(handle([], false)).toEqual([{ kind: "set-state", value: [OTHER_TAG] }]);
    expect(handle([BOUND_TAG], false)).toEqual([
      { kind: "set-state", value: [BOUND_TAG, OTHER_TAG] },
    ]);
    expect(handle([BOUND_TAG, OTHER_TAG], true)).toEqual([
      { kind: "set-state", value: [BOUND_TAG] },
    ]);
  });
});

describe("残す機能の状態", () => {
  test("tag を昇順で重複なく持つ", () => {
    expect(withCarried([41], 40, false)).toEqual([40, 41]);
    expect(withCarried([40, 41], 40, false)).toEqual([40, 41]);
    expect(withCarried([40, 41], 40, true)).toEqual([41]);
  });

  test("符号化して読み戻しても同じになる", () => {
    const { codec } = keptFeaturesState;
    const bytes = Uint8Array.from(encodeToBytes(codec, [3, 40]));
    expect(decodeFromBytes(codec, bytes)).toEqual([3, 40]);
  });
});

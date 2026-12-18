import { keyedRowsState, type KeyedRows } from "@any-bingo/contract/keyed.ts";
import { definePlugin, erasePlugin, type AnyPluginDefinition } from "@any-bingo/contract/plugin.ts";
import { isTileOccupied, occupancyPort } from "@any-bingo/contract/ports/occupancy.ts";
import { describe, expect, test } from "vite-plus/test";

import { scopeOf } from "#/__tests__/support.ts";
import { unwrapOk } from "#/__tests__/unwrap.ts";
import { execute } from "#/execution.ts";
import { contextOfPlugin } from "#/scope.ts";

const BOUND_TAG = 41;
const OTHER_BOUND_TAG = 42;
const FREE_TAG = 43;
const MOVER = "mover";

const keyedPlugin = (id: string, tag: number, movesWithTile: boolean) =>
  erasePlugin(
    definePlugin<{ readonly state: KeyedRows }>({
      id,
      tag,
      label: id,
      icon: "hash",
      enabledByDefault: true,
      state: keyedRowsState({
        keySpace: "tile",
        lifetime: "round",
        valueMax: 8,
        ...(movesWithTile ? { movesWithTile: true as const } : {}),
      }),
    }),
  );

const mover = erasePlugin(
  definePlugin({ id: MOVER, label: MOVER, icon: "hash", enabledByDefault: true }),
);

const plugins = (): AnyPluginDefinition[] => [
  mover,
  keyedPlugin("bound", BOUND_TAG, true),
  keyedPlugin("other-bound", OTHER_BOUND_TAG, true),
  keyedPlugin("free", FREE_TAG, false),
];

const row = (values: Record<number, number>, length = 9): number[] =>
  Array.from({ length }, (_, key) => values[key] ?? 0);

const relocate = (
  sections: Record<number, KeyedRows>,
  move: { boardIndex?: number; from: number; to: number; features?: readonly number[] },
  boardCount = 1,
) => {
  const scope = scopeOf({ plugins: plugins(), sections, boardCount });
  const execution = unwrapOk(
    execute({
      scope,
      origin: MOVER,
      ops: [
        {
          kind: "relocate-tile",
          boardIndex: move.boardIndex ?? 0,
          features: [BOUND_TAG, OTHER_BOUND_TAG],
          ...move,
        },
      ],
    }),
  );
  return { scope, sections: execution.after.sections };
};

describe("マスの移動", () => {
  test("動かせるマスは、マスに付く全ての状態が一緒に先へ移り、元は空になる", () => {
    const { sections } = relocate(
      {
        [BOUND_TAG]: [row({ 1: 3 })],
        [OTHER_BOUND_TAG]: [row({ 1: 5 })],
      },
      { from: 1, to: 7 },
    );
    expect(sections[BOUND_TAG]).toEqual([row({ 7: 3 })]);
    expect(sections[OTHER_BOUND_TAG]).toEqual([row({ 7: 5 })]);
  });

  test("マスに付かない状態は、動かさない", () => {
    const free = [row({ 1: 4, 2: 2 })];
    const { sections } = relocate(
      { [BOUND_TAG]: [row({ 1: 3 })], [FREE_TAG]: free },
      {
        from: 1,
        to: 7,
      },
    );
    expect(sections[FREE_TAG]).toBe(free);
  });

  test("占めているのが 1 つの状態だけでも、動かせる。他の状態の同じマスは空のまま", () => {
    const { sections } = relocate({ [OTHER_BOUND_TAG]: [row({ 1: 5 })] }, { from: 1, to: 2 });
    expect(sections[OTHER_BOUND_TAG]).toEqual([row({ 2: 5 })]);
    expect(sections[BOUND_TAG]).toEqual([]);
  });

  test("先が、どれかの状態に占められていたら、動かさない", () => {
    const start = { [BOUND_TAG]: [row({ 1: 3 })], [OTHER_BOUND_TAG]: [row({ 7: 5 })] };
    const { sections } = relocate(start, { from: 1, to: 7 });
    expect(sections).toEqual(start);
  });

  test("元が空のとき・同じマスのときは、動かさない", () => {
    const start = { [BOUND_TAG]: [row({ 1: 3 })] };
    expect(relocate(start, { from: 4, to: 7 }).sections).toEqual(start);
    expect(relocate(start, { from: 1, to: 1 }).sections).toEqual(start);
  });

  test("盤面に無いマス・盤面は、動かさない", () => {
    const start = { [BOUND_TAG]: [row({ 1: 3 })] };
    expect(relocate(start, { from: 1, to: 40 }).sections).toEqual(start);
    expect(relocate(start, { boardIndex: 3, from: 1, to: 2 }).sections).toEqual(start);
  });

  test("指定した盤面だけを動かす。同じ番号のマスが別の盤面にあっても動かさない", () => {
    const { sections } = relocate(
      { [BOUND_TAG]: [row({ 1: 3 }), row({ 1: 6 })] },
      { boardIndex: 1, from: 1, to: 2 },
      2,
    );
    expect(sections[BOUND_TAG]).toEqual([row({ 1: 3 }), row({ 2: 6 })]);
  });

  test("動かす機能に選んだ状態だけが動き、選ばない状態は元のマスに残る", () => {
    const start = { [BOUND_TAG]: [row({ 1: 3 })], [OTHER_BOUND_TAG]: [row({ 1: 5 })] };
    const { sections } = relocate(start, { from: 1, to: 7, features: [BOUND_TAG] });
    expect(sections[BOUND_TAG]).toEqual([row({ 7: 3 })]);
    expect(sections[OTHER_BOUND_TAG]).toEqual([row({ 1: 5 })]);
  });

  test("選んだ機能のどれにも占められていないマスは、元にならない", () => {
    const start = { [BOUND_TAG]: [row({ 1: 3 })] };
    expect(relocate(start, { from: 1, to: 7, features: [OTHER_BOUND_TAG] }).sections).toEqual(
      start,
    );
    expect(relocate(start, { from: 1, to: 7, features: [] }).sections).toEqual(start);
  });

  test("先を占めているのが選ばない機能だけなら、動かせる", () => {
    const start = { [BOUND_TAG]: [row({ 1: 3 })], [OTHER_BOUND_TAG]: [row({ 7: 5 })] };
    const { sections } = relocate(start, { from: 1, to: 7, features: [BOUND_TAG] });
    expect(sections[BOUND_TAG]).toEqual([row({ 7: 3 })]);
    expect(sections[OTHER_BOUND_TAG]).toEqual([row({ 7: 5 })]);
  });

  test("無効な機能・マスに付かない機能を選んでも、動かさない", () => {
    const start = { [BOUND_TAG]: [row({ 1: 3 })], [FREE_TAG]: [row({ 1: 4 })] };
    expect(relocate(start, { from: 1, to: 7, features: [FREE_TAG, 99] }).sections).toEqual(start);
  });

  test("占められているかを、機能ごとの問い合わせとして読める", () => {
    const scope = scopeOf({
      plugins: plugins(),
      sections: { [BOUND_TAG]: [row({ 1: 3 })], [OTHER_BOUND_TAG]: [row({ 4: 1 })] },
    });
    const occupancy = contextOfPlugin(scope, mover).read(occupancyPort);
    const occupiedBy = (tags: readonly number[]) =>
      Array.from({ length: 9 }, (_, key) => isTileOccupied(occupancy, tags, 0, key));
    expect(occupiedBy([BOUND_TAG, OTHER_BOUND_TAG])).toEqual([
      false,
      true,
      false,
      false,
      true,
      false,
      false,
      false,
      false,
    ]);
    expect(occupiedBy([OTHER_BOUND_TAG])).toEqual([
      false,
      false,
      false,
      false,
      true,
      false,
      false,
      false,
      false,
    ]);
    expect(occupancy.features.map(({ tag, label }) => [tag, label])).toEqual([
      [BOUND_TAG, "bound"],
      [OTHER_BOUND_TAG, "other-bound"],
    ]);
  });
});

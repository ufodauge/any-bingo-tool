import { list, uint } from "@any-bingo/contract/codec/codec.ts";
import { keyedRowsState, type KeyedRows } from "@any-bingo/contract/keyed.ts";
import type { LayoutDecl } from "@any-bingo/contract/layout.ts";
import { definePlugin, erasePlugin, type AnyPluginDefinition } from "@any-bingo/contract/plugin.ts";
import { describe, expect, test } from "vite-plus/test";

import { gridLayoutDecl, scopeOf } from "#/__tests__/support.ts";
import { tileBoundFeaturesOf } from "#/tileBound.ts";
import { canMoveTile, isTileMovable, moveTile, movingTagsOf } from "#/tileMove.ts";

const BOUND_TAG = 41;
const OTHER_BOUND_TAG = 42;
const FREE_TAG = 43;
const MOVER_TAG = 44;

const moverPlugin = erasePlugin(
  definePlugin<{ readonly state: number[] }>({
    id: "mover",
    tag: MOVER_TAG,
    label: "mover",
    icon: "move",
    enabledByDefault: true,
    state: {
      codec: list(uint({ max: 127 }), { max: 127 }),
      lifetime: "persistent",
      empty: () => [],
    },
    tileMove: { keptTags: (kept) => kept },
  }),
);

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

const plugins = (): AnyPluginDefinition[] => [
  keyedPlugin("bound", BOUND_TAG, true),
  keyedPlugin("other-bound", OTHER_BOUND_TAG, true),
  keyedPlugin("free", FREE_TAG, false),
  moverPlugin,
];

const row = (values: Record<number, number>, length = 9): number[] =>
  Array.from({ length }, (_, key) => values[key] ?? 0);

type Setup = {
  sections: Record<number, KeyedRows>;
  keptTags?: readonly number[];
  boardCount?: number;
};

const scopeWith = ({ sections, keptTags, boardCount }: Setup) =>
  scopeOf({
    plugins: plugins(),
    sections: { ...(keptTags && { [MOVER_TAG]: [...keptTags] }), ...sections },
    boardCount,
  });

const moved = (
  setup: Setup,
  move: { boardIndex?: number; from: number; to: number },
): Record<number, unknown> => {
  const scope = scopeWith(setup);
  const { [MOVER_TAG]: _kept, ...sections } = moveTile(scope, { boardIndex: 0, ...move }).after
    .sections;
  return sections;
};

describe("マスの移動", () => {
  test("動かせるマスは、マスに付く全ての状態が一緒に先へ移り、元は空になる", () => {
    const sections = moved(
      { sections: { [BOUND_TAG]: [row({ 1: 3 })], [OTHER_BOUND_TAG]: [row({ 1: 5 })] } },
      { from: 1, to: 7 },
    );
    expect(sections[BOUND_TAG]).toEqual([row({ 7: 3 })]);
    expect(sections[OTHER_BOUND_TAG]).toEqual([row({ 7: 5 })]);
  });

  test("マスに付かない状態は、動かさない", () => {
    const free = [row({ 1: 4, 2: 2 })];
    const sections = moved(
      { sections: { [BOUND_TAG]: [row({ 1: 3 })], [FREE_TAG]: free } },
      { from: 1, to: 7 },
    );
    expect(sections[FREE_TAG]).toBe(free);
  });

  test("占めているのが 1 つの状態だけでも、動かせる。他の状態の同じマスは空のまま", () => {
    const sections = moved(
      { sections: { [OTHER_BOUND_TAG]: [row({ 1: 5 })] } },
      { from: 1, to: 2 },
    );
    expect(sections[OTHER_BOUND_TAG]).toEqual([row({ 2: 5 })]);
    expect(sections[BOUND_TAG]).toEqual([]);
  });

  test("先が、どれかの状態に占められていたら、動かさない", () => {
    const sections = { [BOUND_TAG]: [row({ 1: 3 })], [OTHER_BOUND_TAG]: [row({ 7: 5 })] };
    expect(moved({ sections }, { from: 1, to: 7 })).toEqual(sections);
  });

  test("元が空のとき・同じマスのときは、動かさない", () => {
    const sections = { [BOUND_TAG]: [row({ 1: 3 })] };
    expect(moved({ sections }, { from: 4, to: 7 })).toEqual(sections);
    expect(moved({ sections }, { from: 1, to: 1 })).toEqual(sections);
  });

  test("盤面に無いマス・盤面は、動かさない", () => {
    const sections = { [BOUND_TAG]: [row({ 1: 3 })] };
    expect(moved({ sections }, { from: 1, to: 40 })).toEqual(sections);
    expect(moved({ sections }, { boardIndex: 3, from: 1, to: 2 })).toEqual(sections);
  });

  test("指定した盤面だけを動かす。同じ番号のマスが別の盤面にあっても動かさない", () => {
    const sections = moved(
      { sections: { [BOUND_TAG]: [row({ 1: 3 }), row({ 1: 6 })] }, boardCount: 2 },
      { boardIndex: 1, from: 1, to: 2 },
    );
    expect(sections[BOUND_TAG]).toEqual([row({ 1: 3 }), row({ 2: 6 })]);
  });

  test("元に戻すための前後の状態を持つ 1 つの実行になる", () => {
    const scope = scopeWith({ sections: { [BOUND_TAG]: [row({ 1: 3 })] } });

    const execution = moveTile(scope, { boardIndex: 0, from: 1, to: 7 });

    expect(execution.before).toBe(scope.snapshot);
    expect(execution.after).not.toBe(scope.snapshot);
    expect(execution.applied).toEqual([]);
  });
});

describe("マスを動かす機能", () => {
  const sections = { [BOUND_TAG]: [row({ 1: 3 })] };
  const withoutMover = (overrides: Record<string, boolean>) =>
    scopeOf({ plugins: plugins(), sections, selection: { overrides } });

  test("無効なら、動かせるマスも動かす操作もない", () => {
    const scope = withoutMover({ mover: false });
    expect(isTileMovable(scope, { boardIndex: 0, key: 1 })).toBe(false);
    expect(canMoveTile(scope, { boardIndex: 0, from: 1, to: 7 })).toBe(false);
    expect(movingTagsOf(scope)).toEqual([]);
    expect(moveTile(scope, { boardIndex: 0, from: 1, to: 7 }).after.sections).toBe(sections);
  });

  test("有効なら、動かせる", () => {
    const scope = withoutMover({});
    expect(isTileMovable(scope, { boardIndex: 0, key: 1 })).toBe(true);
  });
});

const layoutOf = (id: string, decl: LayoutDecl<undefined>) =>
  erasePlugin(
    definePlugin({ id, tag: 2, label: id, icon: "grid-3x3", slot: "layout", layout: decl }),
  );

const HOLE_UNIT = 4;

const holedLayout = layoutOf("holed", {
  ...gridLayoutDecl(false),
  compute: (input) => {
    const full = gridLayoutDecl(false).compute(input);
    const present = Uint8Array.from(full.present, (on, unit) => (unit === HOLE_UNIT ? 0 : on));
    const rects = full.rects.filter((_, unit) => unit !== HOLE_UNIT);
    return { ...full, present, rects, contentSlots: rects.length };
  },
});

const mergedLayout = layoutOf("merged", {
  ...gridLayoutDecl(false),
  compute: (input) => {
    const full = gridLayoutDecl(false).compute(input);
    const rects = [{ x: 0, y: 0, width: 2, height: 1 }, ...full.rects.slice(2)];
    return { ...full, rects, contentSlots: rects.length };
  },
});

describe("盤面の形", () => {
  const sections = { [BOUND_TAG]: [row({ 1: 3 })] };

  test("穴のある盤面でも、盤面にあるマスどうしなら動かせる", () => {
    const scope = scopeOf({ plugins: plugins(), sections, layouts: [holedLayout] });
    expect(isTileMovable(scope, { boardIndex: 0, key: 1 })).toBe(true);
    expect(canMoveTile(scope, { boardIndex: 0, from: 1, to: 7 })).toBe(true);
  });

  test("複数のユニットにまたがるマスがある盤面では、動かせない", () => {
    const scope = scopeOf({
      plugins: plugins(),
      sections: { [BOUND_TAG]: [row({ 5: 3 })] },
      layouts: [mergedLayout],
    });
    expect(isTileMovable(scope, { boardIndex: 0, key: 5 })).toBe(false);
    expect(canMoveTile(scope, { boardIndex: 0, from: 5, to: 7 })).toBe(false);
  });
});

describe("動かさずに残す機能", () => {
  test("残す機能に選んだ状態だけが動き、残す状態は元のマスに残る", () => {
    const setup = {
      sections: { [BOUND_TAG]: [row({ 1: 3 })], [OTHER_BOUND_TAG]: [row({ 1: 5 })] },
      keptTags: [OTHER_BOUND_TAG],
    };
    const sections = moved(setup, { from: 1, to: 7 });
    expect(sections[BOUND_TAG]).toEqual([row({ 7: 3 })]);
    expect(sections[OTHER_BOUND_TAG]).toEqual([row({ 1: 5 })]);
  });

  test("動く機能のどれにも占められていないマスは、元にならない", () => {
    const setup = { sections: { [BOUND_TAG]: [row({ 1: 3 })] }, keptTags: [BOUND_TAG] };
    const scope = scopeWith(setup);
    expect(isTileMovable(scope, { boardIndex: 0, key: 1 })).toBe(false);
    expect(moved(setup, { from: 1, to: 7 })).toEqual(setup.sections);
  });

  test("先を占めているのが残す機能だけなら、動かせる", () => {
    const setup = {
      sections: { [BOUND_TAG]: [row({ 1: 3 })], [OTHER_BOUND_TAG]: [row({ 7: 5 })] },
      keptTags: [OTHER_BOUND_TAG],
    };
    const sections = moved(setup, { from: 1, to: 7 });
    expect(sections[BOUND_TAG]).toEqual([row({ 7: 3 })]);
    expect(sections[OTHER_BOUND_TAG]).toEqual([row({ 7: 5 })]);
  });

  test("動く機能は、マスに付く有効な機能から残す機能を除いたもの。無効な機能の tag が入っていても害はない", () => {
    const scope = scopeWith({ sections: {}, keptTags: [OTHER_BOUND_TAG, 99] });
    expect(movingTagsOf(scope)).toEqual([BOUND_TAG]);
    expect(
      tileBoundFeaturesOf(scope.resolution.active.plugins).map(({ tag, label }) => [tag, label]),
    ).toEqual([
      [BOUND_TAG, "bound"],
      [OTHER_BOUND_TAG, "other-bound"],
    ]);
  });

  test("動かせるかの判定は、動かした結果と一致する", () => {
    const scope = scopeWith({ sections: { [BOUND_TAG]: [row({ 1: 3 })] } });
    expect(canMoveTile(scope, { boardIndex: 0, from: 1, to: 7 })).toBe(true);
    expect(canMoveTile(scope, { boardIndex: 0, from: 7, to: 1 })).toBe(false);
  });
});

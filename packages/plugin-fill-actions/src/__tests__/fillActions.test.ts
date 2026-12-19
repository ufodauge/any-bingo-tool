import { paletteColor, tokenColor } from "@any-bingo/contract/color.ts";
import type { Op } from "@any-bingo/contract/op.ts";
import { erasePlugin } from "@any-bingo/contract/plugin.ts";
import { tileColorPort, type TileColorCommand } from "@any-bingo/contract/ports/tileColor.ts";
import type { Tile } from "@any-bingo/contract/topology/topology.ts";
import { NO_INPUT } from "@any-bingo/contract/view.ts";
import { nodeOfKind } from "@any-bingo/engine/__tests__/viewNodes.ts";
import { gridBoards } from "@any-bingo/engine/testing/boards.ts";
import { createHarness } from "@any-bingo/engine/testing/harness.ts";
import { describe, expect, test } from "vite-plus/test";

import { TILE_COLOR_TAG, tileColorStub } from "#/__tests__/tileColorStub.ts";
import { menuPrefsLocal, type MenuPrefs } from "#/menuPrefs.ts";
import { fillActionsMessages } from "#/messages.ts";
import { fillActionsPlugin } from "#/plugin.ts";

const prefs = (patch: Partial<MenuPrefs> = {}): MenuPrefs => ({
  ...menuPrefsLocal.empty(),
  ...patch,
});

const contextWith = (patch: Partial<MenuPrefs>, rows: number[][] = []) =>
  createHarness({
    plugins: [erasePlugin(fillActionsPlugin), erasePlugin(tileColorStub)],
    boards: gridBoards({ size: 3, count: 2 }),
    sections: { [TILE_COLOR_TAG]: rows },
    locals: { "fill-actions": prefs(patch) },
  }).contextFor(fillActionsPlugin);

const centerTile: Tile = { key: 4, x: 1, y: 1, width: 1, height: 1 };
const at = { boardIndex: 0, tile: centerTile, tileIndex: 4 };
const RUN = { kind: "run", boardIndex: 0, key: 4 } as const;

const paintOps = (keys: number[], color: number, boardIndex = 0) => [
  {
    kind: "command",
    port: tileColorPort.id,
    command: { kind: "paint", boardIndex, keys, color },
  },
];

const paintedKeysOf = (ops: readonly Op[] | undefined): number[] =>
  (ops ?? []).flatMap((op) => (op.kind === "command" ? (op.command as TileColorCommand).keys : []));

const menuChildren = (patch: Partial<MenuPrefs> = {}, rows: number[][] = []) =>
  fillActionsPlugin.views?.cellMenu?.(contextWith(patch, rows), at)?.children ?? [];

const run = (patch: Partial<MenuPrefs>, rows: number[][] = []) =>
  fillActionsPlugin.handleIntent?.(contextWith(patch, rows), RUN, NO_INPUT);

describe("マスのメニュー", () => {
  test("色・対象・上書き・実行を出し、色の選択肢は未塗りとパレットの全色", () => {
    const [swatches, segmented, row, runButton] = menuChildren({ color: 2 });
    expect(swatches).toMatchObject({
      kind: "swatches",
      colors: [tokenColor("unpainted"), paletteColor(1), paletteColor(2), paletteColor(3)],
      selected: 2,
    });
    expect(segmented).toMatchObject({
      kind: "segmented",
      options: [{ icon: "square" }, { icon: "move" }, { icon: "shuffle" }],
      selected: 0,
    });
    expect(row).toMatchObject({
      kind: "group",
      children: [{ kind: "toggle", icon: "layers", pressed: false }],
    });
    expect(runButton).toMatchObject({
      kind: "button",
      icon: "brush",
      prominence: "primary",
      closesMenu: true,
      intent: RUN,
    });
  });

  test("色の見本は、ツールチップを出さず、グループの名前を持つ", () => {
    expect(nodeOfKind(menuChildren(), "swatches")).toMatchObject({
      itemTooltips: false,
      label: fillActionsMessages.paintColor,
    });
  });

  test("メニューの区切りは見出しを持たない", () => {
    expect(fillActionsPlugin.views?.cellMenu?.(contextWith({}, []), at)).not.toHaveProperty(
      "label",
    );
  });

  test("選んだ色がパレットの色数を超えていたら、最後の色に丸める", () => {
    expect(nodeOfKind(menuChildren({ color: 9 }), "swatches")).toMatchObject({ selected: 3 });
  });

  test("ランダムのときだけ、マスの数の入力を出し、上限は候補の数にする", () => {
    const [, , row] = menuChildren({ target: "random", count: 20 });
    expect(row).toMatchObject({
      children: [{}, { kind: "number", icon: "hash", value: 9, min: 1, max: 9 }],
    });
  });

  test("候補がないとき、実行を出さない", () => {
    const children = menuChildren({ target: "self" }, [[0, 0, 0, 0, 1]]);
    expect(children).toHaveLength(3);
    expect(JSON.stringify(children)).not.toContain('"brush"');
  });

  test("盤面にないマスには出さない", () => {
    const ctx = contextWith({});
    expect(fillActionsPlugin.views?.cellMenu?.(ctx, { ...at, boardIndex: 5 })).toBeUndefined();
  });
});

describe("実行", () => {
  test("このマスのみ: 未塗りのマスを選んだ色で塗る命令を、塗りのポートへ出す", () => {
    expect(run({ color: 2 })).toEqual(paintOps([4], 2));
  });

  test("塗り済みは、上書きしないと塗らない", () => {
    expect(run({}, [[0, 0, 0, 0, 3]])).toEqual([]);
    expect(run({ overwrite: true }, [[0, 0, 0, 0, 3]])).toEqual(paintOps([4], 1));
  });

  test("上下左右: 未塗りの隣だけ塗る", () => {
    expect(paintedKeysOf(run({ target: "neighbors" }, [[0, 2]])).toSorted((a, b) => a - b)).toEqual(
      [3, 5, 7],
    );
  });

  test("ランダム: 数だけ、未塗りのマスから選ぶ。同じ状態なら同じ結果になる", () => {
    const first = run({ target: "random", count: 3 }, [[1, 1, 1, 0, 0, 0, 0, 0, 0]]);
    const keys = paintedKeysOf(first);
    expect(keys).toHaveLength(3);
    expect(keys.every((key) => key >= 3)).toBe(true);
    expect(new Set(keys).size).toBe(3);
    expect(run({ target: "random", count: 3 }, [[1, 1, 1, 0, 0, 0, 0, 0, 0]])).toEqual(first);
  });

  test("ランダムの数が候補より多ければ、候補をすべて塗る", () => {
    const ops = run({ target: "random", count: 9 }, [[1, 1, 1, 1, 1, 1, 1, 0, 0]]);
    const keys = paintedKeysOf(ops);
    expect(keys.toSorted((a, b) => a - b)).toEqual([7, 8]);
  });

  test("塗る色は、色の数に丸めてから使う", () => {
    expect(run({ color: 9 })).toEqual(paintOps([4], 3));
  });
});

describe("メニューの設定", () => {
  const handle = (
    patch: Partial<MenuPrefs>,
    intent: Parameters<NonNullable<typeof fillActionsPlugin.handleIntent>>[1],
    input: Parameters<NonNullable<typeof fillActionsPlugin.handleIntent>>[2],
  ) => fillActionsPlugin.handleIntent?.(contextWith(patch), intent, input);
  const local = (patch: Partial<MenuPrefs>) => [{ kind: "set-local", value: prefs(patch) }];

  test("色・対象・上書き・個数を、メモリだけの設定に書く", () => {
    expect(handle({}, { kind: "choose-color" }, { kind: "number", value: 3 })).toEqual(
      local({ color: 3 }),
    );
    expect(handle({}, { kind: "choose-target" }, { kind: "number", value: 1 })).toEqual(
      local({ target: "neighbors" }),
    );
    expect(handle({}, { kind: "toggle-overwrite" }, { kind: "boolean", value: true })).toEqual(
      local({ overwrite: true }),
    );
    expect(handle({}, { kind: "choose-count" }, { kind: "number", value: 4.7 })).toEqual(
      local({ count: 4 }),
    );
  });

  test("個数は 1 未満や数でない入力のとき 1 にする", () => {
    expect(handle({}, { kind: "choose-count" }, { kind: "number", value: -2 })).toEqual(
      local({ count: 1 }),
    );
    expect(handle({}, { kind: "choose-count" }, NO_INPUT)).toEqual(local({ count: 1 }));
  });

  test("範囲外の対象や型の違う入力は無視する", () => {
    expect(handle({}, { kind: "choose-target" }, { kind: "number", value: 7 })).toEqual([]);
    expect(handle({}, { kind: "choose-color" }, NO_INPUT)).toEqual([]);
    expect(handle({}, { kind: "toggle-overwrite" }, NO_INPUT)).toEqual([]);
  });

  test("設定は端末に残さず、受け入れる形は自分の形だけ", () => {
    expect(menuPrefsLocal.persistence).toBe("session");
    expect(menuPrefsLocal.accept(prefs({ color: 2 }))).toEqual(prefs({ color: 2 }));
    expect(menuPrefsLocal.accept({ target: "x" })).toBeUndefined();
  });
});

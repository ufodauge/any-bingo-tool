import { paletteColor } from "@any-bingo/contract/color.ts";
import { erasePlugin } from "@any-bingo/contract/plugin.ts";
import type { Tile } from "@any-bingo/contract/topology/topology.ts";
import { NO_INPUT } from "@any-bingo/contract/view.ts";
import { nodeOfKind } from "@any-bingo/engine/__tests__/viewNodes.ts";
import { gridBoards } from "@any-bingo/engine/testing/boards.ts";
import { createHarness } from "@any-bingo/engine/testing/harness.ts";
import { describe, expect, test } from "vite-plus/test";

import { outlinePlugin, outlineState } from "#/plugin.ts";

const OUTLINE_TAG = 20;
const EMPTY_ROW = Array.from({ length: 9 }, () => 0);
const unitTile = (key: number): Tile => ({
  key,
  x: key % 3,
  y: Math.floor(key / 3),
  width: 1,
  height: 1,
});
const outlineContext = (rows: number[][], paintColor = 1) =>
  createHarness({
    plugins: [erasePlugin(outlinePlugin)],
    boards: gridBoards({ size: 3, count: 2 }),
    sections: { [OUTLINE_TAG]: rows },
    locals: { outline: { paintColor } },
  }).contextFor(outlinePlugin);

const tileSetOps = (rows: number[][], boardIndex: number, key: number, color: number) =>
  outlinePlugin.handleIntent?.(
    outlineContext(rows),
    { kind: "outline-tile", boardIndex, key },
    { kind: "number", value: color },
  );

describe("縁どりの見た目", () => {
  test("縁どりの色をパレットの番号で輪にし、背景と中身は触らない", () => {
    const ctx = outlineContext([[0, 2], [1]]);
    const at = (boardIndex: number, key: number) =>
      outlinePlugin.decorateTile?.(ctx, { boardIndex, tile: unitTile(key), tileIndex: key });
    expect(at(0, 1)).toEqual({ ring: paletteColor(2) });
    expect(at(1, 0)).toEqual({ ring: paletteColor(1) });
  });

  test("なし・行やキーが無い・パレットに無い番号は何もしない", () => {
    const ctx = outlineContext([[0, 1, 9]]);
    const at = (boardIndex: number, key: number) =>
      outlinePlugin.decorateTile?.(ctx, { boardIndex, tile: unitTile(key), tileIndex: key });
    expect(at(0, 0)).toBeUndefined();
    expect(at(0, 8)).toBeUndefined();
    expect(at(1, 0)).toBeUndefined();
    expect(at(0, 2)).toBeUndefined();
  });

  test("縁どりは印の層に置く", () => {
    expect(outlinePlugin.layer).toBe("mark");
  });
});

describe("縁どりの道具", () => {
  const paint = outlinePlugin.tools?.find((tool) => tool.id === "paint");

  test("押したマスと、ドラッグで入ったマスを、選んだ色で縁どる", () => {
    const ctx = outlineContext([[0, 0, 0, 0, 0, 0, 0, 0, 0]], 2);
    const press = paint?.press?.(ctx, { kind: "tile", boardIndex: 1, key: 4 });
    expect(press?.ops).toEqual([
      {
        kind: "set-state",
        value: [EMPTY_ROW, [0, 0, 0, 0, 2, 0, 0, 0, 0]],
      },
    ]);
    const enter = paint?.enter?.(ctx, { kind: "tile", boardIndex: 0, key: 1 }, undefined);
    expect(enter?.ops).toEqual([
      {
        kind: "set-state",
        value: [[0, 2, 0, 0, 0, 0, 0, 0, 0], EMPTY_ROW],
      },
    ]);
  });

  test("マス以外の対象には何もしない", () => {
    const ctx = outlineContext([]);
    expect(paint?.press?.(ctx, { kind: "edge", boardIndex: 0, edge: 3 }).ops).toEqual([]);
  });

  test("色の選択肢はパレットの全色となしで、選ぶと端末の状態に書く", () => {
    const ctx = outlineContext([], 2);
    const [swatches] = paint?.options?.(ctx) ?? [];
    expect(swatches).toMatchObject({
      kind: "swatches",
      colors: [paletteColor(1), paletteColor(2), paletteColor(3)],
      shape: "ring",
      selected: 2,
    });
    expect(
      outlinePlugin.handleIntent?.(
        ctx,
        { kind: "choose-paint-color" },
        { kind: "number", value: 3 },
      ),
    ).toEqual([{ kind: "set-local", value: { paintColor: 3 } }]);
    expect(outlinePlugin.handleIntent?.(ctx, { kind: "choose-paint-color" }, NO_INPUT)).toEqual([]);
  });
});

describe("縁どりのマスのメニュー", () => {
  test("そのマスの今の色を選択中にした色の選択を出し、選ぶとメニューを閉じる", () => {
    const ctx = outlineContext([[0, 3]]);
    const section = outlinePlugin.views?.cellMenu?.(ctx, {
      boardIndex: 0,
      tile: unitTile(1),
      tileIndex: 1,
    });
    expect(nodeOfKind(section?.children, "swatches")).toMatchObject({
      kind: "swatches",
      selected: 3,
      closesMenu: true,
      intent: { kind: "outline-tile", boardIndex: 0, key: 1 },
    });
  });

  test("選んだ色をそのマスに書き、なし (0) で消す", () => {
    const rows = (value: number) => [[0, value, 0, 0, 0, 0, 0, 0, 0], EMPTY_ROW];
    expect(tileSetOps([[]], 0, 1, 2)).toEqual([{ kind: "set-state", value: rows(2) }]);
    expect(tileSetOps(rows(2), 0, 1, 0)).toEqual([{ kind: "set-state", value: rows(0) }]);
  });

  test("パレットの色数を超える色は色数に丸める", () => {
    expect(tileSetOps([[]], 0, 0, 7)).toEqual([
      { kind: "set-state", value: [[3, 0, 0, 0, 0, 0, 0, 0, 0], EMPTY_ROW] },
    ]);
  });
});

describe("縁どりの状態", () => {
  test("空のときは書かない形で、色の削除で番号を詰める対象になる", () => {
    expect(outlineState.empty()).toEqual([]);
  });

  test("色の削除で、消した色は 0、後ろの色は番号を詰める", () => {
    const remap = (n: number) => (n === 2 ? 0 : n > 2 ? n - 1 : n);
    expect(outlineState.remapPalette?.([[0, 1, 2, 3]], remap)).toEqual([[0, 1, 0, 2]]);
  });

  test("全ボードのリセットで消え、指定ボードのリセットはそのボードだけ消える", () => {
    const rows = [[1, 2], [3]];
    expect(outlineState.reset?.(rows, { kind: "all" })).toEqual([]);
    expect(outlineState.reset?.(rows, { kind: "board", index: 1 })).toEqual([[1, 2], [0]]);
  });
});

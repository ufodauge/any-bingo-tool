import { paletteColor } from "@any-bingo/contract/color.ts";
import { erasePlugin } from "@any-bingo/contract/plugin.ts";
import { buildTopology } from "@any-bingo/contract/topology/topology.ts";
import { NO_INPUT } from "@any-bingo/contract/view.ts";
import { nodeOfKind } from "@any-bingo/engine/__tests__/viewNodes.ts";
import { boardsOfRects, gridBoards } from "@any-bingo/engine/testing/boards.ts";
import { createHarness } from "@any-bingo/engine/testing/harness.ts";
import { describe, expect, test } from "vite-plus/test";

import { wallsPlugin, wallsState } from "#/plugin.ts";
import { isSideOn, menuColor, sideEdges, toggledSideValue } from "#/sides.ts";

const WALLS_TAG = 21;
const SIZE = 3;
const EDGE_COUNT = 2 * SIZE * (SIZE + 1);
const emptyRow = () => Array.from({ length: EDGE_COUNT }, () => 0);
const rowWith = (values: Record<number, number>) =>
  emptyRow().map((value, edge) => values[edge] ?? value);

const BIG_TILE_RECTS = [
  { x: 0, y: 0, width: 2, height: 2 },
  { x: 2, y: 0, width: 1, height: 1 },
  { x: 2, y: 1, width: 1, height: 1 },
  { x: 0, y: 2, width: 1, height: 1 },
  { x: 1, y: 2, width: 1, height: 1 },
  { x: 2, y: 2, width: 1, height: 1 },
];

const bigTileTopology = () =>
  buildTopology({ width: SIZE, height: SIZE }, new Uint8Array(9).fill(1), BIG_TILE_RECTS);

const wallsContext = (rows: number[][], paintColor = 1, bigTile = false) =>
  createHarness({
    plugins: [erasePlugin(wallsPlugin)],
    boards: bigTile ? boardsOfRects(SIZE, [BIG_TILE_RECTS]) : gridBoards({ size: SIZE, count: 1 }),
    sections: { [WALLS_TAG]: rows },
    locals: { walls: { paintColor } },
  }).contextFor(wallsPlugin);

const draw = wallsPlugin.tools?.find((tool) => tool.id === "draw");
const edgeTarget = (edge: number) => ({ kind: "edge", boardIndex: 0, edge }) as const;
const setState = (row: number[]) => ({ kind: "set-state", value: [row] });

describe("壁の見た目", () => {
  test("壁の色を、辺の色としてパレットの番号で出す", () => {
    const ctx = wallsContext([rowWith({ 4: 2 })]);
    expect(wallsPlugin.decorateEdge?.(ctx, 0, 4)).toEqual({ color: paletteColor(2) });
    expect(wallsPlugin.decorateEdge?.(ctx, 0, 5)).toBeUndefined();
  });

  test("パレットに無い番号・盤面に無いボードの辺は出さない", () => {
    const ctx = wallsContext([rowWith({ 4: 9 })]);
    expect(wallsPlugin.decorateEdge?.(ctx, 0, 4)).toBeUndefined();
    expect(wallsPlugin.decorateEdge?.(ctx, 3, 4)).toBeUndefined();
  });

  test("タイルの内部に入った辺は、データが残っていても出さない", () => {
    const topology = bigTileTopology();
    const inside = Array.from({ length: topology.edgeCount }, (_, edge) => edge).find(
      (edge) => !topology.isVisibleEdge(edge),
    );
    expect(inside).toBeDefined();
    const row = rowWith({ [inside!]: 1 });
    expect(wallsPlugin.decorateEdge?.(wallsContext([row], 1, true), 0, inside!)).toBeUndefined();
    expect(wallsPlugin.decorateEdge?.(wallsContext([row], 1, false), 0, inside!)).toEqual({
      color: paletteColor(1),
    });
  });
});

describe("壁の道具", () => {
  test("押した辺が選んだ色でなければその色にし、ドラッグで入った辺も同じ値にする", () => {
    const ctx = wallsContext([emptyRow()], 2);
    const press = draw?.press?.(ctx, edgeTarget(4));
    expect(press?.ops).toEqual([setState(rowWith({ 4: 2 }))]);
    expect(press?.memo).toBe(2);
    expect(draw?.enter?.(ctx, edgeTarget(5), press!.memo).ops).toEqual([
      setState(rowWith({ 5: 2 })),
    ]);
  });

  test("押した辺がすでに選んだ色なら消し、ドラッグで入った辺も消す", () => {
    const ctx = wallsContext([rowWith({ 4: 2, 5: 2 })], 2);
    const press = draw?.press?.(ctx, edgeTarget(4));
    expect(press?.ops).toEqual([setState(rowWith({ 5: 2 }))]);
    expect(press?.memo).toBe(0);
    expect(draw?.enter?.(ctx, edgeTarget(5), press!.memo).ops).toEqual([
      setState(rowWith({ 4: 2 })),
    ]);
  });

  test("ドラッグの途中の値は道具の memo だけに持ち、別のドラッグに引き継がない", () => {
    const ctx = wallsContext([rowWith({ 4: 1 })], 1);
    expect(draw?.press?.(ctx, edgeTarget(4)).memo).toBe(0);
    expect(draw?.press?.(ctx, edgeTarget(5)).memo).toBe(1);
  });

  test("辺以外の対象には何もしない", () => {
    const ctx = wallsContext([]);
    expect(draw?.press?.(ctx, { kind: "tile", boardIndex: 0, key: 0 }).ops).toEqual([]);
  });

  test("色の選択肢はパレットの全色と消しゴムで、選ぶと端末の状態に書く", () => {
    const ctx = wallsContext([], 2);
    const [swatches] = draw?.options?.(ctx) ?? [];
    expect(swatches).toMatchObject({
      kind: "swatches",
      colors: [paletteColor(1), paletteColor(2), paletteColor(3)],
      shape: "bar",
      selected: 2,
    });
    expect(
      wallsPlugin.handleIntent?.(ctx, { kind: "choose-paint-color" }, { kind: "number", value: 0 }),
    ).toEqual([{ kind: "set-local", value: { paintColor: 0 } }]);
    expect(wallsPlugin.handleIntent?.(ctx, { kind: "choose-paint-color" }, NO_INPUT)).toEqual([]);
  });
});

describe("壁のマスのメニュー", () => {
  const at = { boardIndex: 0, tile: { key: 0, x: 0, y: 0, width: 1, height: 1 }, tileIndex: 0 };

  test("上下左右のボタンは、その側の辺が全部選んだ色のとき押された状態で、色を付ける", () => {
    const ctx = wallsContext([rowWith({ 0: 2 })], 2);
    const section = wallsPlugin.views?.cellMenu?.(ctx, at);
    expect(nodeOfKind(section?.children, "sides")).toMatchObject({
      kind: "sides",
      top: { pressed: true, tint: paletteColor(2), disabled: false },
      bottom: { pressed: false, tint: undefined },
      left: { pressed: false },
      right: { pressed: false },
    });
  });

  test("消しゴムの色のときは、パレットの 1 色目で扱う", () => {
    const ctx = wallsContext([rowWith({ 0: 1 })], 0);
    const section = wallsPlugin.views?.cellMenu?.(ctx, at);
    expect(nodeOfKind(section?.children, "sides")).toMatchObject({
      top: { pressed: true, tint: paletteColor(1) },
    });
  });

  test("ボタンを押すと、その側の辺だけが選んだ色に変わり、もう一度押すと消える", () => {
    const toggle = (rows: number[][]) =>
      wallsPlugin.handleIntent?.(
        wallsContext(rows, 2),
        { kind: "toggle-side", boardIndex: 0, key: 4, side: "bottom" },
        NO_INPUT,
      );
    const BOTTOM_EDGE_OF_CENTER = 2 * SIZE + 1;
    expect(toggle([emptyRow()])).toEqual([setState(rowWith({ [BOTTOM_EDGE_OF_CENTER]: 2 }))]);
    expect(toggle([rowWith({ [BOTTOM_EDGE_OF_CENTER]: 2 })])).toEqual([setState(emptyRow())]);
  });
});

describe("壁の状態", () => {
  test("空のときは書かない形で、辺の本数の行を扱う", () => {
    expect(wallsState.empty()).toEqual([]);
    expect(wallsState.keySpace).toBe("edge");
    expect(wallsState.lifetime).toBe("lattice");
  });

  test("色の削除で、消した色は 0、後ろの色は番号を詰める", () => {
    const remap = (n: number) => (n === 2 ? 0 : n > 2 ? n - 1 : n);
    expect(wallsState.remapPalette?.([[0, 1, 2, 3]], remap)).toEqual([[0, 1, 0, 2]]);
  });
});

describe("上下左右のトグル", () => {
  const topology = bigTileTopology();

  test("1x1 のタイルは各側 1 本、大きいタイルは各側に辺が並ぶ", () => {
    expect(sideEdges(topology, 0, "top")).toHaveLength(2);
    expect(sideEdges(topology, 0, "left")).toHaveLength(2);
    expect(sideEdges(topology, 8, "top")).toHaveLength(1);
  });

  test("大きいタイルの下側は、その下の 2 本の横の辺 (y = 2)", () => {
    expect(sideEdges(topology, 0, "bottom").sort((a, b) => a - b)).toEqual([2 * 3 + 0, 2 * 3 + 1]);
    expect(sideEdges(topology, 0, "right").sort((a, b) => a - b)).toEqual([12 + 2, 12 + 4 + 2]);
  });

  test("その側の辺だけが変わる: 全部その色でなければ全部その色に、全部その色なら全部消す", () => {
    let row = Array.from({ length: topology.edgeCount }, () => 0);
    const bottom = sideEdges(topology, 0, "bottom");
    const apply = (edges: number[], color: number) => {
      const value = toggledSideValue(row, edges, color);
      row = row.map((v, i) => (edges.includes(i) ? value : v));
    };

    row[bottom[0]!] = 2;
    apply(bottom, 1);
    expect(bottom.map((e) => row[e])).toEqual([1, 1]);
    expect(row.filter((v) => v !== 0)).toHaveLength(2);

    apply(bottom, 1);
    expect(bottom.map((e) => row[e])).toEqual([0, 0]);
    expect(row.every((v) => v === 0)).toBe(true);

    apply(sideEdges(topology, 0, "top"), 3);
    expect(row.filter((v) => v !== 0)).toHaveLength(2);
    expect(isSideOn(row, sideEdges(topology, 0, "top"), 3)).toBe(true);
    expect(isSideOn(row, bottom, 3)).toBe(false);
  });

  test("隣のタイルと共有する辺は、どちらのタイルからでも同じ辺", () => {
    expect(sideEdges(topology, 2, "left")).toContain(12 + 2);
    expect(sideEdges(topology, 0, "right")).toContain(12 + 2);
  });

  test("メニューの色: ツールの色、消しゴム・範囲外・未設定ならパレットの 1 色目、パレットが空なら 0", () => {
    expect(menuColor(3, 5)).toBe(3);
    expect(menuColor(0, 5)).toBe(1);
    expect(menuColor(6, 5)).toBe(1);
    expect(menuColor(2, 0)).toBe(0);
  });
});

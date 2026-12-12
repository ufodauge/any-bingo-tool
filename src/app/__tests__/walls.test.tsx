import { createStore } from "jotai";
import { describe, expect, test } from "vite-plus/test";

import { collectTools } from "#/core/tool/tools.ts";
import { buildTopology } from "#/core/topology/topology.ts";
import { queryParamsAtom } from "#/features/store/queryParams.ts";
import { wallsPaintColorAtom } from "#/plugins/walls/paintColor.ts";
import { activeToolAtom } from "#/app/activeTool.ts";
import { wallsPlugin } from "#/plugins/walls/index.tsx";
import { plugins } from "#/app/registry.ts";
import {
  boardOf,
  countOf,
  renderBoard,
  stubBrowserLocation,
  type Store,
} from "#/app/__tests__/boardTestSupport.tsx";

stubBrowserLocation();

const EDGE_COUNT = 24;

const board = () =>
  boardOf(
    buildTopology({ width: 3, height: 3 }, new Uint8Array(9).fill(1), [
      { x: 0, y: 0, width: 2, height: 2 },
      { x: 2, y: 0, width: 1, height: 1 },
      { x: 2, y: 1, width: 1, height: 1 },
      { x: 0, y: 2, width: 1, height: 1 },
      { x: 1, y: 2, width: 1, height: 1 },
      { x: 2, y: 2, width: 1, height: 1 },
    ]),
  );

const storeWith = (walls: Record<number, number>) => {
  const store = createStore();
  const status = store.get(queryParamsAtom);
  store.set(queryParamsAtom, {
    ...status,
    core: { ...status.core, boardSize: 3, palette: ["#ff0000", "#00ff00"] },
  });
  store.set(wallsPlugin.stateAtom, [
    Array.from({ length: EDGE_COUNT }, (_, edge) => walls[edge] ?? 0),
  ]);
  return store;
};

const render = (store: Store) => renderBoard(store, board());

/**
 * @example '<div data-wall="6" class="a" style="grid-column:2;grid-row:5">'
 * @example '<div data-wall="10" style="place-self:unsafe center">'
 * @example '<div data-wall="0" id="x" style="">'
 */
const WALL_ELEMENT = /<div data-wall="(?<edge>\d+)"[^>]*style="(?<style>[^"]*)"/g;

const wallStylesOf = (html: string): ReadonlyMap<number, string> =>
  new Map(
    html
      .matchAll(WALL_ELEMENT)
      .map(({ groups }) => [Number(groups!.edge), groups!.style!] as const),
  );

const wallStyleOf = (html: string, edge: number) => wallStylesOf(html).get(edge);

const WALL_LENGTH =
  "calc(100% - 2 * calc(-4px + max(4px, calc(var(--cell-size, 0px) * 0.07)) / 4))";

describe("壁の描画 (BoardOverlay)", () => {
  test("タイルの内部の辺は、データがあっても描かない", () => {
    const innerHorizontal = { 3: 1, 4: 1 };
    const innerVertical = { 13: 2, 17: 2 };
    const html = render(storeWith({ ...innerHorizontal, ...innerVertical, 6: 1 }));
    expect(countOf(html, "data-wall=")).toBe(1);
    expect(html).toContain('data-wall="6"');
  });

  test.each([
    { edge: 6, track: "grid-column:2;grid-row:5" },
    { edge: 10, track: "grid-column:4;grid-row:7" },
    { edge: 20, track: "grid-column:1;grid-row:6" },
    { edge: 19, track: "grid-column:7;grid-row:4" },
  ])("辺 $edge は gap と cell が交互に並ぶトラックの $track に置く", ({ edge, track }) => {
    const html = render(storeWith({ 6: 1, 10: 2, 20: 1, 19: 2 }));
    expect(wallStyleOf(html, edge)).toContain(track);
  });

  test("太さ・長さ・外側の線・gap の中央寄せ", () => {
    const html = render(storeWith({ 10: 2 }));
    const bar = wallStyleOf(html, 10);
    expect(bar).toContain("place-self:unsafe center");
    expect(bar).toContain(`width:${WALL_LENGTH}`);
    expect(bar).toContain("height:max(4px, calc(var(--cell-size, 0px) * 0.07))");
    expect(bar).toContain("background-color:#00ff00");
    expect(bar).toContain(
      "box-shadow:0 0 0 1px color-mix(in oklab, var(--color-base-content) 40%, transparent)",
    );
    expect(html).toContain("grid-template-columns:8px repeat(3, var(--cell-size) 8px)");
    expect(html).toContain("pointer-events-none");
  });

  test("パレットに無い番号と、壁が無いときは何も描かない", () => {
    expect(render(storeWith({ 10: 5 }))).not.toContain("data-wall=");
    expect(render(storeWith({}))).not.toContain("data-wall=");
  });
});

describe("壁ツールの当たり判定", () => {
  const withTool = () => {
    const store = storeWith({});
    store.set(activeToolAtom, "walls.draw");
    return store;
  };

  test("壁ツールの間だけ、見える辺に当たり判定を重ねる (タイル内部の辺には無い)", () => {
    expect(render(storeWith({}))).not.toContain("data-edge=");
    const html = render(withTool());
    expect(countOf(html, "data-edge=")).toBe(20);
    for (const internal of [3, 4, 13, 17]) {
      expect(html).not.toContain(`data-edge="${internal}"`);
    }
    expect(html).toContain("height:max(20px, 16px)");
    expect(html).toContain("width:calc(100% - 2 * 15%)");
  });

  test("ツールは辺の操作だけを持ち、タイルの操作は持たない", () => {
    const tool = collectTools(plugins).find((t) => t.id === "walls.draw")!;
    expect(tool.edgeTargets).toBe(true);
    expect(tool.onEdge).toBeDefined();
    expect(tool.onTile).toBeUndefined();
  });
});

describe("壁ツールの操作 (onEdge)", () => {
  const onEdge = wallsPlugin.tools![0]!.onEdge!;
  const run = (store: Store, kind: "down" | "drag-enter", edge: number) =>
    onEdge({ kind, boardIndex: 0, topology: board().topology, edge, store });
  const rowOf = (store: Store) =>
    store.get(wallsPlugin.stateAtom)[0] ?? Array.from({ length: EDGE_COUNT }, () => 0);

  test("クリック (down) はトグル: 同じ色なら消す", () => {
    const store = storeWith({});
    store.set(wallsPaintColorAtom, 2);
    run(store, "down", 5);
    expect(rowOf(store)[5]).toBe(2);
    run(store, "down", 5);
    expect(rowOf(store)[5]).toBe(0);
    store.set(wallsPlugin.stateAtom, [Object.assign(Array(EDGE_COUNT).fill(0), { 5: 1 })]);
    run(store, "down", 5);
    expect(rowOf(store)[5]).toBe(2);
  });

  test("ドラッグはなぞった辺を同じ値にする", () => {
    const store = storeWith({});
    store.set(wallsPaintColorAtom, 1);
    run(store, "down", 5);
    run(store, "drag-enter", 6);
    run(store, "drag-enter", 7);
    expect(rowOf(store).filter((v) => v === 1)).toHaveLength(3);
    run(store, "down", 6);
    run(store, "drag-enter", 5);
    expect(rowOf(store)[7]).toBe(1);
    expect(rowOf(store)[5]).toBe(0);
    expect(rowOf(store)[6]).toBe(0);
  });

  test("消しゴム (色 0) は辺を消す", () => {
    const store = storeWith({ 8: 1 });
    store.set(wallsPaintColorAtom, 0);
    run(store, "down", 8);
    expect(rowOf(store)[8]).toBe(0);
  });
});

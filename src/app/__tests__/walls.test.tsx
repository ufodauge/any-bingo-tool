import { createStore, Provider } from "jotai";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, test, vi } from "vite-plus/test";

import { BoardView } from "../../core/board/BoardView";
import type { BoardData } from "../../core/board/types";
import { RegistryProvider } from "../../core/plugin/context";
import { iconResourceItemsAtom as iconItemsAtom } from "../../features/store/iconResource";
import { collectTools } from "../../core/tool/tools";
import { buildTopology } from "../../core/topology/topology";
import { queryParamsAtom } from "../../features/store/queryParams";
import { wallsPaintColorAtom } from "../../plugins/walls/paintColor";
import { activeToolAtom } from "../activeTool";
import { plugins, wallsPlugin } from "../registry";

const location = { href: "http://localhost/", pathname: "/" };
beforeEach(() => {
  location.href = "http://localhost/";
  vi.stubGlobal("document", { location });
  vi.stubGlobal("history", {
    state: null,
    replaceState: (_s: unknown, _t: string, url: string) => {
      location.href = `http://localhost${url}`;
    },
  });
  vi.stubGlobal("window", { addEventListener: () => {}, removeEventListener: () => {} });
});
afterEach(() => {
  vi.unstubAllGlobals();
});

// 3x3。左上の 2x2 が 1 つの大きいタイル (key 0)。辺は 24 本 (横 12 + 縦 12)
const board = (): BoardData => {
  const topology = buildTopology({ width: 3, height: 3 }, new Uint8Array(9).fill(1), [
    { x: 0, y: 0, width: 2, height: 2 },
    { x: 2, y: 0, width: 1, height: 1 },
    { x: 2, y: 1, width: 1, height: 1 },
    { x: 0, y: 2, width: 1, height: 1 },
    { x: 1, y: 2, width: 1, height: 1 },
    { x: 2, y: 2, width: 1, height: 1 },
  ]);
  return {
    topology,
    contents: topology.tiles.map((_, i) => ({ pathImage: `p${i}`, url: `/icons/${i}.png` })),
  };
};

const storeWith = (walls: Record<number, number>) => {
  const store = createStore();
  const status = store.get(queryParamsAtom);
  store.set(queryParamsAtom, {
    ...status,
    core: { ...status.core, boardSize: 3, palette: ["#ff0000", "#00ff00"] },
  });
  const row = Array.from({ length: 24 }, () => 0);
  for (const [edge, value] of Object.entries(walls)) row[Number(edge)] = value;
  store.set(wallsPlugin.stateAtom, [row]);
  return store;
};

const render = (store: ReturnType<typeof createStore>) =>
  renderToStaticMarkup(
    <Provider store={store}>
      <RegistryProvider
        plugins={plugins}
        activeToolAtom={activeToolAtom}
        iconItemsAtom={iconItemsAtom}
      >
        <BoardView board={board()} boardIndex={0} scale={100} />
      </RegistryProvider>
    </Provider>,
  );

/** 壁 (data-wall) の枠と棒の style を取り出す */
const wallOf = (html: string, edge: number) =>
  new RegExp(`<div style="([^"]*)"><div data-wall="${edge}"[^>]*style="([^"]*)"`).exec(html);

describe("壁の描画 (BoardOverlay)", () => {
  test("タイルの内部の辺は、データがあっても描かない", () => {
    // 3, 4 = 大きいタイル内部の横の辺、13, 17 = 内部の縦の辺。6 = 大きいタイルの下の辺
    const html = render(storeWith({ 3: 1, 4: 1, 13: 2, 17: 2, 6: 1 }));
    expect(html.match(/data-wall=/g)).toHaveLength(1);
    expect(html).toContain('data-wall="6"');
  });

  test("辺 id と描画位置: 横の辺 y = H は最下段のマスの下端、x = W は右端のマスの右端", () => {
    // 6 = 横 (0, 2): マス (0, 2) の上端。10 = 横 (1, 3): マス (1, 2) の下端
    // 20 = 縦 (0, 2): マス (0, 2) の左端。19 = 縦 (3, 1): マス (2, 1) の右端
    const html = render(storeWith({ 6: 1, 10: 2, 20: 1, 19: 2 }));

    const top = wallOf(html, 6)!;
    expect(top[1]).toContain("grid-column:1;grid-row:3");
    expect(top[2]).toContain("top:calc(-4px - max(4px");

    const bottom = wallOf(html, 10)!;
    expect(bottom[1]).toContain("grid-column:2;grid-row:3");
    expect(bottom[2]).toContain("bottom:calc(-4px - max(4px");
    expect(bottom[2]).toContain("background-color:#00ff00");

    const left = wallOf(html, 20)!;
    expect(left[1]).toContain("grid-column:1;grid-row:3");
    expect(left[2]).toContain("left:calc(-4px - max(4px");

    const right = wallOf(html, 19)!;
    expect(right[1]).toContain("grid-column:3;grid-row:2");
    expect(right[2]).toContain("right:calc(-4px - max(4px");
  });

  test("太さ・両端・外側の線", () => {
    const html = render(storeWith({ 10: 1 }));
    const [, , bar] = wallOf(html, 10)!;
    // 太さは max(4px, セル幅の 7%)。両端は gap の半分だけ伸ばして角でつなぐ
    expect(bar).toContain("height:max(4px, calc(var(--cell-size, 0px) * 0.07))");
    expect(bar).toContain(
      "left:calc(-4px + max(4px, calc(var(--cell-size, 0px) * 0.07)) / 4);right:calc(-4px + max(4px, calc(var(--cell-size, 0px) * 0.07)) / 4)",
    );
    expect(bar).toContain(
      "box-shadow:0 0 0 1px color-mix(in oklab, var(--color-base-content) 40%, transparent)",
    );
    // タイルと同じ template・gap の grid (重ねる側はタイルの操作を邪魔しない)
    expect(html).toContain("pointer-events:none");
    expect(html.match(/repeat\(3, max\(0px, min\(/g)).toHaveLength(2);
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
    expect(html.match(/data-edge=/g)).toHaveLength(20);
    for (const internal of [3, 4, 13, 17]) {
      expect(html).not.toContain(`data-edge="${internal}"`);
    }
    // 太さ max(gap + 12px, 16px)、長さは中央 70% (両端 15% ずつ縮める)
    expect(html).toContain("height:max(20px, 16px)");
    expect(html).toContain("left:15%;right:15%");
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
  const run = (store: ReturnType<typeof createStore>, kind: "down" | "drag-enter", edge: number) =>
    onEdge({ kind, boardIndex: 0, topology: board().topology, edge, store });
  // 全部 0 の行は書き込み時に落ちるので、無ければ 0 の行として扱う
  const rowOf = (store: ReturnType<typeof createStore>) =>
    store.get(wallsPlugin.stateAtom)[0] ?? Array.from({ length: 24 }, () => 0);

  test("クリック (down) はトグル: 同じ色なら消す", () => {
    const store = storeWith({});
    store.set(wallsPaintColorAtom, 2);
    run(store, "down", 5);
    expect(rowOf(store)[5]).toBe(2);
    run(store, "down", 5);
    expect(rowOf(store)[5]).toBe(0);
    // 違う色が入っている辺は選んだ色に塗り替える
    store.set(wallsPlugin.stateAtom, [Object.assign(Array(24).fill(0), { 5: 1 })]);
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
    // 消す辺から始めたドラッグは、なぞった辺を消す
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

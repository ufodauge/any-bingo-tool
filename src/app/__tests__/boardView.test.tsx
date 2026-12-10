import { createStore, Provider } from "jotai";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, test, vi } from "vite-plus/test";

import { BoardView } from "../../core/board/BoardView";
import type { BoardData } from "../../core/board/types";
import { RegistryProvider } from "../../core/plugin/context";
import { iconResourceItemsAtom as iconItemsAtom } from "../../features/store/iconResource";
import { computeLayouts, topologyOf } from "../../core/plugin/layout";
import { queryParamsAtom } from "../../features/store/queryParams";
import { concealPlugin } from "../../plugins/conceal";
import { fillPlugin } from "../../plugins/fill";
import { layoutGridPlugin } from "../../plugins/layout-grid";
import { outlinePlugin } from "../../plugins/outline";
import { activeToolAtom } from "../activeTool";
import { plugins } from "../registry";

// URL (location / history) を差し替えて、atom がプラグインの状態を通して URL を読み書きする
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

// 3x3 の通常配置。1 マス目 (key 0) と中央 (key 4) だけ塗る
const board = (): BoardData => {
  const [layout] = computeLayouts({
    layout: layoutGridPlugin.layout!,
    options: undefined,
    size: 3,
    boardCount: 1,
    seed: 1,
    boardSeeds: undefined,
  });
  const topology = topologyOf(layout!);
  return {
    topology,
    contents: topology.tiles.map((_, i) => ({ pathImage: `p${i}`, url: `/icons/${i}.png` })),
  };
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

describe("BoardView / TileView", () => {
  test("格子は Topology から CSS grid にする (列数・マスの大きさ・全タイル)", () => {
    const html = render(createStore());
    expect(html).toContain("repeat(3, max(0px, min((100cqw * 1 - 8px * 2) / 3");
    expect(html.match(/alt="cell-/g)).toHaveLength(9);
    // タイルの grid 位置
    expect(html).toContain("grid-column:1 / span 1;grid-row:1 / span 1");
    expect(html).toContain("grid-column:3 / span 1;grid-row:3 / span 1");
    // ⋯ メニューのボタン
    expect(html.match(/⋯/g)).toHaveLength(9);
  });

  test("未塗りは未着色の背景、塗ると塗り色、アイコンの画像を出す", () => {
    const store = createStore();
    store.set(queryParamsAtom, {
      ...store.get(queryParamsAtom),
      core: { ...store.get(queryParamsAtom).core, palette: ["#ff0000", "#00ff00"] },
    });
    store.set(fillPlugin.stateAtom, [[2, 0, 0, 0, 1, 0, 0, 0, 0]]);
    const html = render(store);
    expect(html).toContain("background-color:var(--color-base-100)");
    expect(html).toContain("background-color:#00ff00");
    expect(html).toContain("background-color:#ff0000");
    expect(html).toContain('src="/icons/4.png"');
    expect(html).not.toContain("var(--color-base-300)");
  });

  test("伏せる: 未塗りのタイルだけ、割り当て順の添字を出して伏せ色にする", () => {
    const store = createStore();
    store.set(queryParamsAtom, {
      ...store.get(queryParamsAtom),
      core: { ...store.get(queryParamsAtom).core, palette: ["#ff0000"] },
    });
    store.set(fillPlugin.stateAtom, [[0, 0, 0, 0, 1, 0, 0, 0, 0]]);
    store.set(concealPlugin.stateAtom, 0b01);
    const html = render(store);

    expect(html.match(/background-color:var\(--color-base-300\)/g)).toHaveLength(8);
    expect(html).toContain('<span class="text-base-content/50 grid text-xl">0</span>');
    expect(html).toContain('<span class="text-base-content/50 grid text-xl">8</span>');
    // 塗ったタイル (添字 4) は伏せず、中身のアイコンを出す
    expect(html).not.toContain('<span class="text-base-content/50 grid text-xl">4</span>');
    expect(html).toContain('src="/icons/4.png"');
    expect(html).not.toContain('src="/icons/0.png"');
  });

  test("縁どり: ring の box-shadow と広げた余白を出し、縁どりの無いタイルには出さない", () => {
    const store = createStore();
    store.set(queryParamsAtom, {
      ...store.get(queryParamsAtom),
      core: { ...store.get(queryParamsAtom).core, palette: ["#ff0000", "#00ff00"] },
    });
    store.set(outlinePlugin.stateAtom, [[0, 0, 0, 0, 2, 0, 0, 0, 0]]);
    const html = render(store);
    expect(html.match(/box-shadow:/g)).toHaveLength(1);
    expect(html).toContain(
      "box-shadow:inset 0 0 0 max(4px, calc(var(--cell-size, 0px) * 0.08)) #00ff00",
    );
    // リングの内側の 1px の線
    expect(html).toContain("color-mix(in oklab, var(--color-base-content) 40%, transparent)");
    // アイコンの余白を太さぶん広げる
    expect(html).toContain("padding:calc(0.25rem + max(4px, calc(var(--cell-size, 0px) * 0.08)))");
    expect(html).toContain("--cell-size:max(0px, min(");
  });

  test("縁どりは伏せている間も出る", () => {
    const store = createStore();
    store.set(queryParamsAtom, {
      ...store.get(queryParamsAtom),
      core: { ...store.get(queryParamsAtom).core, palette: ["#ff0000"] },
    });
    store.set(outlinePlugin.stateAtom, [[0, 1, 0, 0, 0, 0, 0, 0, 0]]);
    store.set(concealPlugin.stateAtom, 0b01);
    const html = render(store);
    expect(html.match(/background-color:var\(--color-base-300\)/g)).toHaveLength(9);
    expect(html.match(/box-shadow:inset 0 0 0 max\(4px[^;]*#ff0000/g)).toHaveLength(1);
  });
});

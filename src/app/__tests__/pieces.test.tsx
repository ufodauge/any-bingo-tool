import { atom, createStore, Provider } from "jotai";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, test, vi } from "vite-plus/test";

import { BoardView } from "../../core/board/BoardView";
import type { BoardData } from "../../core/board/types";
import { RegistryProvider } from "../../core/plugin/context";
import { computeLayouts, topologyOf } from "../../core/plugin/layout";
import { queryParamsAtom } from "../../features/store/queryParams";
import { layoutGridPlugin } from "../../plugins/layout-grid";
import type { Piece, PieceRows } from "../../plugins/pieces/def";
import { activeToolAtom } from "../activeTool";
import { piecesPlugin, plugins } from "../registry";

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

const iconItemsAtom = atom([
  { id: "a", url: "/r/a.png" },
  { id: "b", url: "/r/b.png" },
]);

const render = (rows: PieceRows, toolId?: string) => {
  const store = createStore();
  const status = store.get(queryParamsAtom);
  store.set(queryParamsAtom, {
    ...status,
    core: { ...status.core, boardSize: 3, palette: ["#ff0000", "#00ff00"] },
  });
  store.set(piecesPlugin.stateAtom, rows);
  if (toolId) store.set(activeToolAtom, toolId);
  return renderToStaticMarkup(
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
};

const at = (key: number, n: number, icon = 0, color = 0): Piece[] =>
  Array.from({ length: n }, () => ({ key, icon, color }));

describe("キャラのバッジ描画 (TileView)", () => {
  test("リソースの画像とリングの色で描く。伏せていても出る", () => {
    const html = render([[{ key: 4, icon: 1, color: 2 }]]);
    expect(html.match(/data-badge=/g)).toHaveLength(1);
    expect(html).toContain('src="/r/b.png"');
    expect(html).toContain("3px solid #00ff00");
  });

  test("4 体までは全部出し、超えたら +n にまとめる", () => {
    const four = render([at(4, 4)]);
    expect(four.match(/data-badge=/g)).toHaveLength(4);
    expect(four).not.toContain("+");
    const seven = render([at(4, 7)]);
    expect(seven.match(/data-badge=/g)).toHaveLength(4);
    expect(seven).toContain("+3");
  });

  test("アイコン番号が範囲外なら画像でなく「?」", () => {
    const html = render([[{ key: 0, icon: 99, color: 0 }]]);
    expect(html.match(/data-badge=/g)).toHaveLength(1);
    expect(html).toContain(">?</button>");
    expect(html).not.toContain("/r/");
  });

  test("キャラ配置ツールの間だけバッジは押せる (pointer-events-auto)", () => {
    const rows = [at(4, 1)];
    expect(render(rows)).not.toContain("pointer-events-auto");
    expect(render(rows, "pieces.place")).toContain("pointer-events-auto");
  });
});

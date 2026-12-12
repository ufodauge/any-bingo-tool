import { atom, createStore } from "jotai";
import { describe, expect, test } from "vite-plus/test";

import type { Piece, PieceRows } from "#/plugins/pieces/def.ts";
import { activeToolAtom } from "#/app/activeTool.ts";
import { piecesPlugin } from "#/plugins/pieces/index.tsx";
import {
  countOf,
  gridBoard,
  renderBoard,
  stubBrowserLocation,
  withPalette,
} from "#/app/__tests__/boardTestSupport.tsx";

stubBrowserLocation();

const iconItemsAtom = atom([
  { id: "a", url: "/r/a.png" },
  { id: "b", url: "/r/b.png" },
]);

const render = (rows: PieceRows, toolId?: string) => {
  const store = createStore();
  withPalette(store, ["#ff0000", "#00ff00"]);
  store.set(piecesPlugin.stateAtom, rows);
  if (toolId) store.set(activeToolAtom, toolId);
  return renderBoard(store, gridBoard(3), iconItemsAtom);
};

const BADGE = "data-badge=";

const at = (key: number, n: number, icon = 0, color = 0): Piece[] =>
  Array.from({ length: n }, () => ({ key, icon, color }));

describe("キャラのバッジ描画 (TileView)", () => {
  test("リソースの画像とリングの色で描く。伏せていても出る", () => {
    const html = render([[{ key: 4, icon: 1, color: 2 }]]);
    expect(countOf(html, BADGE)).toBe(1);
    expect(html).toContain('src="/r/b.png"');
    expect(html).toContain("3px solid #00ff00");
  });

  test("4 体までは全部出し、超えたら +n にまとめる", () => {
    const four = render([at(4, 4)]);
    expect(countOf(four, BADGE)).toBe(4);
    expect(four).not.toContain("+");
    const seven = render([at(4, 7)]);
    expect(countOf(seven, BADGE)).toBe(4);
    expect(seven).toContain("+3");
  });

  test("アイコン番号が範囲外なら画像でなく「?」", () => {
    const html = render([[{ key: 0, icon: 99, color: 0 }]]);
    expect(countOf(html, BADGE)).toBe(1);
    expect(html).toContain(">?</button>");
    expect(html).not.toContain("/r/");
  });

  test("キャラ配置ツールの間だけバッジは押せる (pointer-events-auto)", () => {
    const rows = [at(4, 1)];
    expect(render(rows)).not.toContain("pointer-events-auto");
    expect(render(rows, "pieces.place")).toContain("pointer-events-auto");
  });
});

import { createStore } from "jotai";
import { describe, expect, test } from "vite-plus/test";

import { concealPlugin } from "#/plugins/conceal/index.tsx";
import { fillPlugin } from "#/plugins/fill/index.tsx";
import { outlinePlugin } from "#/plugins/outline/index.tsx";
import {
  countOf,
  gridBoard,
  renderBoard,
  stubBrowserLocation,
  withPalette,
} from "#/app/__tests__/boardTestSupport.tsx";

stubBrowserLocation();

const render = (store: ReturnType<typeof createStore>) => renderBoard(store, gridBoard(3));

const CONCEALED_BACKGROUND = "background-color:var(--color-border-strong)";
/**
 * @example "--tile-ring:#ff0000"
 * @example "style=\"--tile-ring:#ff0000;grid-column:1\""
 * @example "--tile-ring:#ff0000"
 */
const RED_OUTLINE_SHADOW = /--tile-ring:#ff0000/g;

describe("BoardView / TileView", () => {
  test("格子は Topology から CSS grid にする (列数・マスの大きさ・全タイル)", () => {
    const html = render(createStore());
    expect(html).toContain("--cell-size:max(0px, min((100cqw * 1 - 8px * 2) / 3");
    expect(html).toContain("repeat(3, var(--cell-size))");
    expect(countOf(html, 'alt="cell-')).toBe(9);
    expect(html).toContain("grid-column:1 / span 1;grid-row:1 / span 1");
    expect(html).toContain("grid-column:3 / span 1;grid-row:3 / span 1");
    expect(countOf(html, "data-cell-menu-trigger")).toBe(9);
  });

  test("未塗りは未着色の背景、塗ると塗り色、アイコンの画像を出す", () => {
    const store = createStore();
    withPalette(store, ["#ff0000", "#00ff00"]);
    store.set(fillPlugin.stateAtom, [[2, 0, 0, 0, 1, 0, 0, 0, 0]]);
    const html = render(store);
    expect(html).toContain("background-color:var(--color-raised)");
    expect(html).toContain("background-color:#00ff00");
    expect(html).toContain("background-color:#ff0000");
    expect(html).toContain('src="/icons/4.png"');
    expect(html).not.toContain("var(--color-border-strong)");
  });

  test("伏せる: 未塗りのタイルだけ、割り当て順の添字を出して伏せ色にする", () => {
    const store = createStore();
    withPalette(store, ["#ff0000"]);
    store.set(fillPlugin.stateAtom, [[0, 0, 0, 0, 1, 0, 0, 0, 0]]);
    store.set(concealPlugin.stateAtom, 0b01);
    const html = render(store);

    expect(countOf(html, CONCEALED_BACKGROUND)).toBe(8);
    expect(html).toMatch(/class="_concealed_\w+">0</);
    expect(html).toMatch(/class="_concealed_\w+">8</);
    expect(html).not.toMatch(/class="_concealed_\w+">4</);
    expect(html).toContain('src="/icons/4.png"');
    expect(html).not.toContain('src="/icons/0.png"');
  });

  test("縁どり: ring の色と広げた余白を出し、縁どりの無いタイルには出さない", () => {
    const store = createStore();
    withPalette(store, ["#ff0000", "#00ff00"]);
    store.set(outlinePlugin.stateAtom, [[0, 0, 0, 0, 2, 0, 0, 0, 0]]);
    const html = render(store);
    expect(countOf(html, "data-ringed")).toBe(2);
    expect(countOf(html, "--tile-ring:#00ff00")).toBe(1);
    expect(html).toContain("--cell-size:max(0px, min(");
  });

  test("縁どりは伏せている間も出る", () => {
    const store = createStore();
    withPalette(store, ["#ff0000"]);
    store.set(outlinePlugin.stateAtom, [[0, 1, 0, 0, 0, 0, 0, 0, 0]]);
    store.set(concealPlugin.stateAtom, 0b01);
    const html = render(store);
    expect(countOf(html, CONCEALED_BACKGROUND)).toBe(9);
    expect(html.match(RED_OUTLINE_SHADOW)).toHaveLength(1);
  });
});

import { createStore, Provider } from "jotai";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, test, vi } from "vite-plus/test";

import { BoardView } from "../../core/board/BoardView";
import type { BoardData } from "../../core/board/types";
import { RegistryProvider } from "../../core/plugin/context";
import { computeLayouts, topologyOf } from "../../core/plugin/layout";
import { runInTransaction } from "../../core/state/queryParams";
import { ShapeGrid } from "../../features/settings/ShapeGrid";
import { boardsAtom } from "../../features/store/layout";
import { iconResourceItemsAtom as iconItemsAtom } from "../../features/store/iconResource";
import {
  layoutModeAtom,
  layoutModeOf,
  setShapeAtom,
  withLayoutMode,
  withShape,
} from "../../features/store/layoutMode";
import { queryParamsAtom, undoAtom } from "../../features/store/queryParams";
import { layoutShapePlugin } from "../../plugins/layout-shape";
import { editUnit } from "../../plugins/layout-shape/edit";
import { fullShape, type ShapeState } from "../../plugins/layout-shape/shape";
import { activeToolAtom } from "../activeTool";
import { defaultGameStatus, fillPlugin, plugins, wallsPlugin } from "../registry";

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

const SHAPE_TAG = 3;

// 5x3 の外形。(1, 1) と (4, 2) が欠けている
const holey: ShapeState = {
  width: 5,
  height: 3,
  present: [1, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 0],
};

const storeWith = (shape: ShapeState) => {
  const store = createStore();
  const status = store.get(queryParamsAtom);
  store.set(queryParamsAtom, {
    core: { ...status.core, layoutTag: SHAPE_TAG },
    sections: { ...status.sections, [SHAPE_TAG]: shape },
  });
  return store;
};

const boardOf = (shape: ShapeState): BoardData => {
  const [layout] = computeLayouts({
    layout: layoutShapePlugin.layout!,
    options: shape,
    size: 7,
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

const render = (store: ReturnType<typeof createStore>, shape = holey) =>
  renderToStaticMarkup(
    <Provider store={store}>
      <RegistryProvider
        plugins={plugins}
        activeToolAtom={activeToolAtom}
        iconItemsAtom={iconItemsAtom}
      >
        <BoardView board={boardOf(shape)} boardIndex={0} scale={100} />
      </RegistryProvider>
    </Provider>,
  );

describe("非正方形の盤の描画 (BoardView)", () => {
  test("grid は width 列 x height 行。マスの大きさは幅と高さそれぞれで収まる小さいほう", () => {
    const html = render(storeWith(holey));
    // 5 列 x 3 行: 幅は gap 4 本、高さは gap 2 本を引いて、列数・行数で割る
    expect(html).toContain(
      "repeat(5, max(0px, min((100cqw * 1 - 8px * 4) / 5, (100cqh * 1 - 8px * 2) / 3)))",
    );
    // 縦長 (3x5) は逆になる
    const tall = render(storeWith(fullShape(3, 5)), fullShape(3, 5));
    expect(tall).toContain(
      "repeat(3, max(0px, min((100cqw * 1 - 8px * 2) / 3, (100cqh * 1 - 8px * 4) / 5)))",
    );
  });

  test("存在するマスだけをタイルにする (欠けたマスは何も描かない)", () => {
    const html = render(storeWith(holey));
    expect(html.match(/alt="cell-/g)).toHaveLength(13);
    // 欠けた (1, 1) のタイルは無い
    expect(html).not.toContain("grid-column:2 / span 1;grid-row:2 / span 1");
    expect(html).toContain("grid-column:1 / span 1;grid-row:2 / span 1");
    expect(html).not.toContain("data-absent=");
  });

  test("欠けたマスは、形を編集するツールの間だけ点線の枠 (当たり判定つき) で出る", () => {
    const store = storeWith(holey);
    store.set(activeToolAtom, "shape.edit");
    const html = render(store);
    expect(html.match(/data-absent=/g)).toHaveLength(2);
    expect(html).toContain('data-absent="6"');
    expect(html).toContain('data-absent="14"');
    expect(html).toContain("border-dashed");
    expect(html).toContain("grid-column:2;grid-row:2");
    expect(html).toContain("pointer-events:auto");

    // 別のツールでは何も描かない
    store.set(activeToolAtom, "fill.paint");
    expect(render(store)).not.toContain("data-absent=");
  });

  test("自由な形が選ばれていなければ、保存されたツールが shape.edit でも描かない", () => {
    const store = createStore();
    store.set(activeToolAtom, "shape.edit");
    expect(render(store)).not.toContain("data-absent=");
  });

  test("欠けたマスに接する壁の辺は描く (両側が欠けた辺は描かない)", () => {
    const store = storeWith(holey);
    // 横の辺 (1, 1): 上のマス (1, 0) と欠けた (1, 1) の間 = 1 * 5 + 1 = 6
    // 横の辺 (4, 3): 欠けた (4, 2) の下 (盤の外) = 3 * 5 + 4 = 19
    store.set(wallsPlugin.stateAtom, [
      Object.assign(Array(2 * 5 * 3 + 5 + 3).fill(0), { 6: 1, 19: 1 }),
    ]);
    store.set(queryParamsAtom, {
      ...store.get(queryParamsAtom),
      core: { ...store.get(queryParamsAtom).core, palette: ["#ff0000"] },
    });
    const html = render(store);
    expect(html).toContain('data-wall="6"');
    expect(html).not.toContain('data-wall="19"');
  });
});

describe("外形の編集 (shape.edit)", () => {
  const presentOf = (store: ReturnType<typeof createStore>) =>
    store.get(layoutShapePlugin.stateAtom).present;

  test("down で切り替え、ドラッグは最初のマスを切り替えた後の値で塗りつぶす", () => {
    const store = storeWith(holey);
    // 有るマス (0) から始めて消す -> なぞった有るマス (1) も消え、欠けたマス (6) は消えたまま
    editUnit(store, layoutShapePlugin, 0, "down");
    editUnit(store, layoutShapePlugin, 1, "drag-enter");
    editUnit(store, layoutShapePlugin, 6, "drag-enter");
    expect(presentOf(store).slice(0, 7)).toEqual([0, 0, 1, 1, 1, 1, 0]);
    // 欠けたマス (6) から始めると有効にし、なぞったマスも有効にする
    editUnit(store, layoutShapePlugin, 6, "down");
    editUnit(store, layoutShapePlugin, 1, "drag-enter");
    editUnit(store, layoutShapePlugin, 0, "drag-enter");
    expect(presentOf(store).slice(0, 7)).toEqual([1, 1, 1, 1, 1, 1, 1]);
  });

  test("ドラッグ全体で undo は 1 件", () => {
    const store = storeWith(holey);
    runInTransaction(() => {
      editUnit(store, layoutShapePlugin, 0, "down");
      editUnit(store, layoutShapePlugin, 1, "drag-enter");
      editUnit(store, layoutShapePlugin, 2, "drag-enter");
    });
    expect(presentOf(store).slice(0, 3)).toEqual([0, 0, 0]);
    store.set(undoAtom);
    expect(presentOf(store)).toEqual(holey.present);
  });

  test("外形の編集では、塗り・壁の状態を消さない。幅・高さの変更では lattice / round を消す", () => {
    const store = storeWith(holey);
    store.set(fillPlugin.stateAtom, [[0, 1, 2]]);
    store.set(wallsPlugin.stateAtom, [[0, 1]]);
    editUnit(store, layoutShapePlugin, 0, "down");
    expect(store.get(fillPlugin.stateAtom)).toEqual([[0, 1, 2]]);
    expect(store.get(wallsPlugin.stateAtom)).toEqual([[0, 1]]);

    store.set(setShapeAtom, { ...fullShape(6, 3) });
    expect(store.get(fillPlugin.stateAtom)).toEqual([]);
    expect(store.get(wallsPlugin.stateAtom)).toEqual([]);
    expect(store.get(layoutShapePlugin.stateAtom).width).toBe(6);
  });

  test("最後の 1 マスは消せない", () => {
    const single: ShapeState = { width: 3, height: 3, present: [0, 0, 0, 0, 1, 0, 0, 0, 0] };
    const store = storeWith(single);
    editUnit(store, layoutShapePlugin, 4, "down");
    expect(presentOf(store)).toEqual(single.present);
  });
});

describe("マスの配置の選択", () => {
  test("自由な形を選んだ直後は、いまの boardSize の全マスが有効", () => {
    const status = structuredClone(defaultGameStatus);
    status.core.boardSize = 5;
    const next = withLayoutMode(status, "shape");
    expect(layoutModeOf(next)).toBe("shape");
    expect(next.core.layoutTag).toBe(SHAPE_TAG);
    expect(next.sections[SHAPE_TAG]).toEqual(fullShape(5, 5));
    // 格子の大きさは変わらないので、状態はリセットしない
    status.sections[10] = [[1, 2]];
    expect(withLayoutMode(status, "shape").sections[10]).toEqual([[1, 2]]);
  });

  test("自由な形から戻すとき、格子の大きさが変わるなら lattice / round をリセットする", () => {
    const status = withShape(withLayoutMode(structuredClone(defaultGameStatus), "shape"), {
      ...fullShape(5, 4),
    });
    status.sections[10] = [[1, 2]];
    status.sections[21] = [[0, 1]];
    const back = withLayoutMode(status, "normal");
    expect(layoutModeOf(back)).toBe("normal");
    expect(back.sections[10]).toEqual([]);
    expect(back.sections[21]).toEqual([]);
    // 外形の状態 (persistent) は残るが、再び選ぶと全マス有効から始まる
    expect(back.sections[SHAPE_TAG]).toEqual(fullShape(5, 4));
  });

  test("従来の 3 択 (通常 / 正方形のみのランダム / ランダム) の URL 表現は変わらない", () => {
    const status = structuredClone(defaultGameStatus);
    const square = withLayoutMode(status, "random-square");
    expect(square.core.layoutTag).toBe(2);
    expect(square.sections[2]).toEqual({ squareOnly: true });
    expect(withLayoutMode(square, "random").sections[2]).toEqual({ squareOnly: false });
    expect(withLayoutMode(square, "normal").core.layoutTag).toBe(1);
  });

  test("atom 経由でも選べて、盤 (boardsAtom) は外形のタイルと中身の数になる", () => {
    const store = createStore();
    store.set(layoutModeAtom, "shape");
    store.set(setShapeAtom, holey);
    expect(store.get(layoutModeAtom)).toBe("shape");
    const [board] = store.get(boardsAtom);
    expect(board!.topology.lattice).toEqual({ width: 5, height: 3 });
    expect(board!.topology.tiles).toHaveLength(13);
    expect(board!.contents).toHaveLength(13);
  });
});

describe("設定の外形グリッド (ShapeGrid)", () => {
  const render = (shape: ShapeState) =>
    renderToStaticMarkup(
      <Provider store={storeWith(shape)}>
        <ShapeGrid shape={shape} />
      </Provider>,
    );

  test("幅 x 高さ分のセルを並べ、有効は塗り・欠けは点線で区別する", () => {
    const html = render(holey);
    expect(html.match(/data-cell=/g)).toHaveLength(15);
    expect(html).toContain("repeat(5, 1.5rem)");
    expect(html).toContain("repeat(3, 1.5rem)");
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(13);
    expect(html.match(/aria-pressed="false"/g)).toHaveLength(2);
    expect(html.match(/border-dashed/g)).toHaveLength(2);
    expect(html.match(/bg-primary/g)).toHaveLength(13);
  });

  test("欠けたマスは data-cell の番号 (x + y * W) で分かる", () => {
    const html = render(holey);
    expect(html).toMatch(/data-cell="6"[^>]*aria-pressed="false"/);
    expect(html).toMatch(/data-cell="14"[^>]*aria-pressed="false"/);
    expect(html).toMatch(/data-cell="0"[^>]*aria-pressed="true"/);
  });
});

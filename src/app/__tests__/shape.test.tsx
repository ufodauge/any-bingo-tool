import { createStore, Provider } from "jotai";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vite-plus/test";

import { computeLayouts, topologyOf } from "#/core/plugin/layout.ts";
import { runInTransaction } from "#/core/state/queryParams.ts";
import { ShapeGrid } from "#/features/settings/ShapeGrid.tsx";
import { boardsAtom } from "#/features/store/layout.ts";
import { layoutModeAtom, setShapeAtom } from "#/features/store/layoutMode.ts";
import { queryParamsAtom, undoAtom } from "#/features/store/queryParams.ts";
import { layoutRandomRectsPlugin } from "#/plugins/layout-random-rects/index.tsx";
import { layoutShapePlugin } from "#/plugins/layout-shape/index.tsx";
import { editUnit } from "#/plugins/layout-shape/edit.ts";
import { fullShape, type ShapeState } from "#/plugins/layout-shape/shape.ts";
import { activeToolAtom } from "#/app/activeTool.ts";
import type { GameStatus } from "#/core/state/status.ts";
import { defaultGameStatus } from "#/app/codecRegistry.ts";
import { fillPlugin } from "#/plugins/fill/index.tsx";
import { wallsPlugin } from "#/plugins/walls/index.tsx";
import {
  boardOf,
  countOf,
  renderBoard,
  stubBrowserLocation,
  type Store,
} from "#/app/__tests__/boardTestSupport.tsx";

stubBrowserLocation();

const SHAPE_TAG = 3;

const holey: ShapeState = {
  width: 5,
  height: 3,
  present: [1, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 0],
};

const EDGES_OF_HOLEY = 2 * 5 * 3 + 5 + 3;
const EDGE_BELOW_PRESENT_ABOVE_ABSENT = 1 * 5 + 1;
const EDGE_BELOW_ABSENT_AT_BOARD_END = 3 * 5 + 4;

const storeWith = (shape: ShapeState): Store => {
  const store = createStore();
  const status = store.get(queryParamsAtom);
  store.set(queryParamsAtom, {
    core: { ...status.core, layoutTag: SHAPE_TAG },
    sections: { ...status.sections, [SHAPE_TAG]: shape },
  });
  return store;
};

const shapeBoardOf = (shape: ShapeState) => {
  const [layout] = computeLayouts({
    layout: layoutShapePlugin.layout!,
    options: shape,
    size: 7,
    boardCount: 1,
    seed: 1,
    boardSeeds: undefined,
  });
  return boardOf(topologyOf(layout!));
};

const render = (store: Store, shape = holey) => renderBoard(store, shapeBoardOf(shape));

describe("非正方形の盤の描画 (BoardView)", () => {
  test("grid は width 列 x height 行。マスの大きさは幅と高さそれぞれで収まる小さいほう", () => {
    const html = render(storeWith(holey));
    expect(html).toContain(
      "--cell-size:max(0px, min((100cqw * 1 - 8px * 4) / 5, (100cqh * 1 - 8px * 2) / 3))",
    );
    expect(html).toContain("repeat(5, var(--cell-size))");
    const tall = render(storeWith(fullShape(3, 5)), fullShape(3, 5));
    expect(tall).toContain(
      "--cell-size:max(0px, min((100cqw * 1 - 8px * 2) / 3, (100cqh * 1 - 8px * 4) / 5))",
    );
  });

  test("存在するマスだけをタイルにする (欠けたマスは何も描かない)", () => {
    const html = render(storeWith(holey));
    expect(countOf(html, 'alt="cell-')).toBe(13);
    expect(html).not.toContain("grid-column:2 / span 1;grid-row:2 / span 1");
    expect(html).toContain("grid-column:1 / span 1;grid-row:2 / span 1");
    expect(html).not.toContain("data-absent=");
  });

  test("欠けたマスは、形を編集するツールの間だけ点線の枠 (当たり判定つき) で出る", () => {
    const store = storeWith(holey);
    store.set(activeToolAtom, "shape.edit");
    const html = render(store);
    expect(countOf(html, "data-absent=")).toBe(2);
    expect(html).toContain('data-absent="6"');
    expect(html).toContain('data-absent="14"');
    expect(html).toContain("border-dashed");
    expect(html).toContain("grid-column:2;grid-row:2");
    expect(html).toContain("pointer-events:auto");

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
    store.set(wallsPlugin.stateAtom, [
      Object.assign(Array(EDGES_OF_HOLEY).fill(0), {
        [EDGE_BELOW_PRESENT_ABOVE_ABSENT]: 1,
        [EDGE_BELOW_ABSENT_AT_BOARD_END]: 1,
      }),
    ]);
    store.set(queryParamsAtom, {
      ...store.get(queryParamsAtom),
      core: { ...store.get(queryParamsAtom).core, palette: ["#ff0000"] },
    });
    const html = render(store);
    expect(html).toContain(`data-wall="${EDGE_BELOW_PRESENT_ABOVE_ABSENT}"`);
    expect(html).not.toContain(`data-wall="${EDGE_BELOW_ABSENT_AT_BOARD_END}"`);
  });
});

describe("外形の編集 (shape.edit)", () => {
  const presentOf = (store: ReturnType<typeof createStore>) =>
    store.get(layoutShapePlugin.stateAtom).present;

  test("down で切り替え、ドラッグは最初のマスを切り替えた後の値で塗りつぶす", () => {
    const store = storeWith(holey);
    editUnit(store, layoutShapePlugin, 0, "down");
    editUnit(store, layoutShapePlugin, 1, "drag-enter");
    editUnit(store, layoutShapePlugin, 6, "drag-enter");
    expect(presentOf(store).slice(0, 7)).toEqual([0, 0, 1, 1, 1, 1, 0]);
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

const storeWithStatus = (edit: (status: GameStatus) => void): Store => {
  const store = createStore();
  const status = structuredClone(defaultGameStatus);
  edit(status);
  store.set(queryParamsAtom, status);
  return store;
};

const updateSections = (store: Store, sections: GameStatus["sections"]): void => {
  const status = store.get(queryParamsAtom);
  store.set(queryParamsAtom, { ...status, sections: { ...status.sections, ...sections } });
};

describe("マスの配置の選択", () => {
  test("自由な形を選んだ直後は、いまの boardSize の全マスが有効", () => {
    const store = storeWithStatus((status) => {
      status.core.boardSize = 5;
    });
    store.set(layoutModeAtom, "shape");
    const next = store.get(queryParamsAtom);
    expect(store.get(layoutModeAtom)).toBe("shape");
    expect(next.core.layoutTag).toBe(SHAPE_TAG);
    expect(next.sections[SHAPE_TAG]).toEqual(fullShape(5, 5));
    updateSections(store, { 10: [[1, 2]] });
    store.set(layoutModeAtom, "shape");
    expect(store.get(queryParamsAtom).sections[10]).toEqual([[1, 2]]);
  });

  test("自由な形から戻すとき、格子の大きさが変わるなら lattice / round をリセットする", () => {
    const store = storeWithStatus(() => {});
    store.set(layoutModeAtom, "shape");
    store.set(setShapeAtom, { ...fullShape(5, 4) });
    updateSections(store, { 10: [[1, 2]], 21: [[0, 1]] });
    store.set(layoutModeAtom, "normal");
    expect(store.get(layoutModeAtom)).toBe("normal");
    expect(store.get(fillPlugin.stateAtom)).toEqual([]);
    expect(store.get(wallsPlugin.stateAtom)).toEqual([]);
    expect(store.get(layoutShapePlugin.stateAtom)).toEqual(fullShape(5, 4));
  });

  test("従来の 3 択 (通常 / 正方形のみのランダム / ランダム) の URL 表現は変わらない", () => {
    const store = storeWithStatus(() => {});
    store.set(layoutModeAtom, "random-square");
    expect(store.get(queryParamsAtom).core.layoutTag).toBe(2);
    expect(store.get(layoutRandomRectsPlugin.stateAtom)).toEqual({ squareOnly: true });
    store.set(layoutModeAtom, "random");
    expect(store.get(layoutRandomRectsPlugin.stateAtom)).toEqual({ squareOnly: false });
    store.set(layoutModeAtom, "normal");
    expect(store.get(queryParamsAtom).core.layoutTag).toBe(1);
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

/**
 * @example '<button data-cell="6" class="x" aria-pressed="false">'
 * @example '<button data-cell="0" aria-pressed="true">'
 * @example '<div data-cell="14" role="b" aria-pressed="false">'
 */
const CELL_PRESSED = /data-cell="(?<cell>\d+)"[^>]*aria-pressed="(?<pressed>true|false)"/g;

const pressedCellsOf = (html: string): ReadonlyMap<number, boolean> =>
  new Map(
    html
      .matchAll(CELL_PRESSED)
      .map(({ groups }) => [Number(groups!.cell), groups!.pressed === "true"] as const),
  );

describe("設定の外形グリッド (ShapeGrid)", () => {
  const render = (shape: ShapeState) =>
    renderToStaticMarkup(
      <Provider store={storeWith(shape)}>
        <ShapeGrid shape={shape} />
      </Provider>,
    );

  test("幅 x 高さ分のセルを並べ、有効は塗り・欠けは点線で区別する", () => {
    const html = render(holey);
    expect(countOf(html, "data-cell=")).toBe(15);
    expect(html).toContain("repeat(5, 1.5rem)");
    expect(html).toContain("repeat(3, 1.5rem)");
    expect(countOf(html, 'aria-pressed="true"')).toBe(13);
    expect(countOf(html, 'aria-pressed="false"')).toBe(2);
    expect(countOf(html, "border-dashed")).toBe(2);
    expect(countOf(html, "bg-primary")).toBe(13);
  });

  test("欠けたマスは data-cell の番号 (x + y * W) で分かる", () => {
    const pressed = pressedCellsOf(render(holey));
    expect(pressed.get(6)).toBe(false);
    expect(pressed.get(14)).toBe(false);
    expect(pressed.get(0)).toBe(true);
  });
});

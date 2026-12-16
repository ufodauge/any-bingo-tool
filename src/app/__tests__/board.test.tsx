import type { GameStatus } from "@any-bingo/engine/status.ts";
import { cellMenuViews, promptViews } from "@any-bingo/engine/views.ts";
import { badgeIdOf } from "@any-bingo/plugin-pieces/badge.ts";
import { describe, expect, test, vi } from "vite-plus/test";

import {
  badgeAt,
  chooseNumber,
  chooseTool,
  clickOn,
  countOf,
  currentStatus,
  dragAcross,
  edgeAt,
  findViewNode,
  gameWith,
  intentTo,
  renderBoard,
  stubBrowser,
  tileAt,
  unitAt,
  type Store,
} from "#/app/__tests__/support.tsx";
import { builtinRegistry } from "#/app/registry.ts";
import { engineScopeAtom, togglePluginAtom } from "#/app/scope.ts";
import { withLayoutMode, withRuleTag } from "#/app/statusEdits.ts";
import { boardsAtom } from "#/features/store/layout.ts";

vi.hoisted(() => {
  const icons = Array.from({ length: 4 }, (_, i) => ({ id: `icon-${i}`, url: `/icons/${i}.png` }));
  const cache = JSON.stringify(icons);
  Object.assign(globalThis, {
    window: {
      localStorage: {
        getItem: (key: string) => (key === "icons:resource-cache" ? cache : null),
        setItem: () => {},
        removeItem: () => {},
      },
    },
  });
});

stubBrowser();

const tagOf = (id: string): number => builtinRegistry.pluginById(id)!.tag!;

const CHOOSE_PAINT_COLOR = { kind: "choose-paint-color" } as const;

const smallGame = (edit: (status: GameStatus) => GameStatus = (s) => s): Store =>
  gameWith((status) => edit({ ...status, core: { ...status.core, boardSize: 3 } }));

const tileCount = (html: string): number => countOf(html, "_tile_");

const paintedWith = (html: string, color: number): number =>
  countOf(html, `background-color:var(--palette-${color});grid-column`);

/**
 * @example '<div data-wall="6" class="a">'
 * @example 'data-wall="12"'
 * @example '<div id="x" data-wall="0" style="">'
 */
const WALL_ATTRIBUTE = /data-wall="(?<edge>\d+)"/g;

const wallEdgesIn = (html: string): number[] =>
  Array.from(html.matchAll(WALL_ATTRIBUTE), (match) => Number(match.groups!.edge));

const piecesOf = (store: Store, boardIndex: number) =>
  ((currentStatus(store).sections[tagOf("pieces")] as { key: number }[][] | undefined) ?? [])[
    boardIndex
  ] ?? [];

describe("塗る", () => {
  test("ドラッグでなぞったマスが、選んだ色で塗られて描かれる", () => {
    const store = smallGame();
    chooseNumber(store, "fill", CHOOSE_PAINT_COLOR, 2);
    chooseTool(store, "fill.paint");

    dragAcross(store, "fill.paint", [tileAt(0, 0), tileAt(0, 1), tileAt(0, 4)]);

    expect(paintedWith(renderBoard(store, 0), 2)).toBe(3);
  });

  test("「塗らない」の色でなぞると、塗られたマスが消える", () => {
    const store = smallGame();
    chooseNumber(store, "fill", CHOOSE_PAINT_COLOR, 1);
    chooseTool(store, "fill.paint");
    dragAcross(store, "fill.paint", [tileAt(0, 0), tileAt(0, 1)]);
    chooseNumber(store, "fill", CHOOSE_PAINT_COLOR, 0);

    dragAcross(store, "fill.paint", [tileAt(0, 1)]);

    expect(paintedWith(renderBoard(store, 0), 1)).toBe(1);
  });

  test("クリックの道具では、押すたびにマスの色がパレットの順に切り替わる", () => {
    const store = smallGame();
    chooseTool(store, "fill.cycle");

    clickOn(store, "fill.cycle", tileAt(0, 2));
    expect(paintedWith(renderBoard(store, 0), 1)).toBe(1);

    clickOn(store, "fill.cycle", tileAt(0, 2));
    expect(paintedWith(renderBoard(store, 0), 1)).toBe(0);
    expect(paintedWith(renderBoard(store, 0), 2)).toBe(1);
  });
});

describe("壁", () => {
  const withWalls = (): Store => {
    const store = smallGame();
    store.set(togglePluginAtom, "walls");
    chooseNumber(store, "walls", CHOOSE_PAINT_COLOR, 2);
    chooseTool(store, "walls.draw");
    return store;
  };

  test("辺をなぞると壁が引かれ、壁の描画に辺の番号が出る", () => {
    const store = withWalls();

    dragAcross(store, "walls.draw", [edgeAt(0, 4), edgeAt(0, 5)]);

    expect(wallEdgesIn(renderBoard(store, 0))).toEqual([4, 5]);
  });

  test("壁のある辺から始めてなぞると、壁が消える", () => {
    const store = withWalls();
    dragAcross(store, "walls.draw", [edgeAt(0, 4), edgeAt(0, 5), edgeAt(0, 6)]);

    dragAcross(store, "walls.draw", [edgeAt(0, 5), edgeAt(0, 6)]);

    expect(wallEdgesIn(renderBoard(store, 0))).toEqual([4]);
  });

  test("壁のない辺から始めると、途中の壁のある辺にも壁を引く (消さない)", () => {
    const store = withWalls();
    dragAcross(store, "walls.draw", [edgeAt(0, 5)]);

    dragAcross(store, "walls.draw", [edgeAt(0, 4), edgeAt(0, 5)]);

    expect(wallEdgesIn(renderBoard(store, 0))).toEqual([4, 5]);
  });

  test("マスのメニューの辺のボタンで、そのマスの辺に壁を引ける", () => {
    const store = withWalls();
    const tile = store.get(boardsAtom)[0]!.topology.tiles[4]!;
    const sections = cellMenuViews(store.get(engineScopeAtom), {
      boardIndex: 0,
      tile,
      tileIndex: 4,
    });
    const walls = sections.find(({ pluginId }) => pluginId === "walls")!;
    const top = findViewNode(walls.value.children, (n) => n.kind === "sides");

    expect(top?.kind).toBe("sides");
    if (top?.kind !== "sides" || top.top.kind !== "button") throw new Error("no top button");
    intentTo(store, "walls", top.top.intent, { kind: "none" });

    expect(wallEdgesIn(renderBoard(store, 0))).toEqual([tile.x + tile.y * 3]);
  });
});

describe("キャラ", () => {
  const withPieces = (): Store => {
    const store = smallGame();
    store.set(togglePluginAtom, "pieces");
    store.set(togglePluginAtom, "empty-contents");
    chooseNumber(store, "pieces", { kind: "choose-icon" }, 2);
    chooseNumber(store, "pieces", { kind: "choose-color" }, 1);
    chooseTool(store, "pieces.place");
    return store;
  };

  test("空の盤面のマスを押すと、選んだキャラが置かれて描かれる", () => {
    const store = withPieces();

    dragAcross(store, "pieces.place", [tileAt(0, 4)]);

    expect(piecesOf(store, 0).map(({ key }) => key)).toEqual([4]);
    expect(countOf(renderBoard(store, 0), "data-badge=")).toBe(1);
  });

  test("キャラをつかんで別のマスで離すと、キャラが動く", () => {
    const store = withPieces();
    dragAcross(store, "pieces.place", [tileAt(0, 4)]);

    dragAcross(store, "pieces.place", [badgeAt(0, 4, badgeIdOf(0)), tileAt(0, 8)]);

    expect(piecesOf(store, 0).map(({ key }) => key)).toEqual([8]);
  });

  test("キャラを別のキャラの上にドラッグしても、2 つとも残る", () => {
    const store = withPieces();
    dragAcross(store, "pieces.place", [tileAt(0, 4)]);
    dragAcross(store, "pieces.place", [tileAt(0, 5)]);

    dragAcross(store, "pieces.place", [badgeAt(0, 4, badgeIdOf(0)), badgeAt(0, 5, badgeIdOf(1))]);

    expect(piecesOf(store, 0)).toHaveLength(2);
  });

  test("キャラをつかんで、元のマスで離すと、キャラが外れる", () => {
    const store = withPieces();
    dragAcross(store, "pieces.place", [tileAt(0, 4)]);

    dragAcross(store, "pieces.place", [badgeAt(0, 4, badgeIdOf(0)), tileAt(0, 4)]);

    expect(piecesOf(store, 0)).toEqual([]);
  });

  test("キャラを動かす操作は、履歴の 1 歩になる", () => {
    const store = withPieces();
    dragAcross(store, "pieces.place", [tileAt(0, 4)]);
    const placed = currentStatus(store);

    dragAcross(store, "pieces.place", [badgeAt(0, 4, badgeIdOf(0)), tileAt(0, 8)]);

    expect(currentStatus(store)).not.toEqual(placed);
  });

  test("「中身なし」を有効にすると、盤面にマスの中身 (アイコン) が出ない", () => {
    const store = smallGame();
    const withContents = renderBoard(store, 0);
    store.set(togglePluginAtom, "empty-contents");
    const withoutContents = renderBoard(store, 0);

    expect(countOf(withContents, "<img")).toBeGreaterThan(0);
    expect(countOf(withoutContents, "<img")).toBe(0);
  });
});

describe("形の編集", () => {
  const shapeGame = (): Store => {
    const store = smallGame((status) => withLayoutMode(status, "shape", builtinRegistry));
    chooseTool(store, "layout-shape.edit");
    return store;
  };

  test("単位マスをなぞると、そのマスが欠け、盤面のマスが減る", () => {
    const store = shapeGame();
    expect(tileCount(renderBoard(store, 0))).toBe(9);

    dragAcross(store, "layout-shape.edit", [unitAt(0, 3), unitAt(0, 4), unitAt(0, 5)]);

    expect(tileCount(renderBoard(store, 0))).toBe(6);
  });

  test("欠けたマスから始めてなぞると、なぞったマスが戻り、欠けたマスはなくなる", () => {
    const store = shapeGame();
    dragAcross(store, "layout-shape.edit", [unitAt(0, 3), unitAt(0, 4)]);

    dragAcross(store, "layout-shape.edit", [unitAt(0, 3), unitAt(0, 4), unitAt(0, 5)]);

    expect(tileCount(renderBoard(store, 0))).toBe(9);
  });

  test("形の編集の道具は、形を選んでいる間だけ選べる", () => {
    const store = smallGame();

    expect(() => chooseTool(store, "layout-shape.edit")).toThrow();
  });

  test("単位マスの対象は、欠けたマスも含めた格子の全部に出る", () => {
    const store = shapeGame();
    dragAcross(store, "layout-shape.edit", [unitAt(0, 0)]);

    const html = renderBoard(store, 0);

    expect(countOf(html, "data-unit=")).toBe(9);
    expect(countOf(html, "data-present")).toBe(8);
  });

  test("形づくりのお邪魔の選択を待つ間、候補のマスだけが選べる印になる", () => {
    const store = gameWith((status) => ({
      ...status,
      core: {
        ...withRuleTag(status, tagOf("rule-shapes")).core,
        boardCount: 2,
        seedScope: "per-board",
        boardSize: 6,
      },
      sections: {
        [tagOf("rule-shapes")]: pendingPickState({ obstacles: [[3, 9], []] }),
      },
    }));

    const html = renderBoard(store, 0);

    expect(countOf(html, "data-prompt")).toBe(2);
    expect(countOf(renderBoard(store, 1), "data-prompt")).toBe(0);
    expect(promptViews(store.get(engineScopeAtom)).map(({ value }) => value.candidates)).toEqual([
      [3, 9],
    ]);
  });

  test("お邪魔を選ぶと、そのお邪魔が消えて、選択待ちが終わる", () => {
    const store = gameWith((status) => ({
      ...status,
      core: {
        ...withRuleTag(status, tagOf("rule-shapes")).core,
        boardCount: 2,
        seedScope: "per-board",
        boardSize: 6,
      },
      sections: { [tagOf("rule-shapes")]: pendingPickState({ obstacles: [[3, 9], []] }) },
    }));
    const [prompt] = promptViews(store.get(engineScopeAtom));

    intentTo(store, prompt!.pluginId, prompt!.value.intent, { kind: "number", value: 9 });

    const state = currentStatus(store).sections[tagOf("rule-shapes")] as {
      pending: unknown;
      obstacles: number[][];
    };
    expect(state.pending).toBeUndefined();
    expect(state.obstacles[0]).toEqual([3]);
    expect(promptViews(store.get(engineScopeAtom))).toEqual([]);
  });
});

const pendingPickState = ({ obstacles }: { obstacles: number[][] }) => ({
  turn: { completedRounds: 0, stage: 0, winner: 1, draft: [] },
  enforcement: "block",
  scores: [],
  obstacles,
  invincible: [],
  reset: { status: "dormant", holder: 0, rights: [] },
  champion: 0,
  pending: {
    team: 1,
    effects: { picksLeft: 1, clearsObstacles: false, diamondCenters: [], pluses: 0 },
    waiting: [],
  },
});

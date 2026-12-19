import { fillActionsMessages } from "@any-bingo/plugin-fill-actions/messages.ts";
import { fillMessages } from "@any-bingo/plugin-fill/messages.ts";
import { layoutShapeMessages } from "@any-bingo/plugin-layout-shape/messages.ts";
import { piecesMessages } from "@any-bingo/plugin-pieces/messages.ts";
import { DEFAULT_EFFECT_SETUP } from "@any-bingo/plugin-rule-shapes/effects.ts";
import { DEFAULT_SCORING } from "@any-bingo/plugin-rule-shapes/scoring.ts";
import { NO_EFFECTS } from "@any-bingo/plugin-rule-shapes/state.ts";
import { wallsMessages } from "@any-bingo/plugin-walls/messages.ts";
// @vitest-environment jsdom
import { fireEvent, within } from "@testing-library/react";
import { describe, expect, test } from "vite-plus/test";

import {
  chooseRadio,
  clickOn,
  closeSettings,
  dragAcross,
  dragOver,
  enablePlugin,
  grabAndDrop,
  grabWithPointer,
  isPressed,
  openApp,
  openCellMenu,
  openSettings,
  paletteIndexOf,
  pressButton,
  stubBrowserBetweenTests,
  tileContentsIn,
  tooltipsShownBy,
  type RenderedApp,
  pressSetting,
} from "#/app/__tests__/domSupport.tsx";
import { builtinRegistry } from "#/app/registry.ts";
import { withRuleTag } from "#/app/statusEdits.ts";
import { headerMessages } from "#/messages/header.ts";
import { settingsMessages } from "#/messages/settings.ts";

stubBrowserBetweenTests();

const paintedTiles = (app: RenderedApp, boardIndex: number): number[] =>
  Array.from(app.board(boardIndex).querySelectorAll<HTMLElement>("[data-tile]"))
    .filter((tile) => paletteIndexOf(tile) !== 0)
    .map((tile) => Number(tile.dataset.tile));

describe("塗る", () => {
  test("色送りの道具では、マスを押すたびに色がパレットの順に切り替わる", () => {
    const app = openApp();

    clickOn(app.tile(0, 10));
    expect(paletteIndexOf(app.tile(0, 10))).toBe(1);

    clickOn(app.tile(0, 10));
    expect(paletteIndexOf(app.tile(0, 10))).toBe(2);
  });

  test("ペイントの道具で色を選び、マスを押すと、その色に塗られる", () => {
    const app = openApp();
    pressButton(fillMessages.paintTool);
    expect(isPressed(fillMessages.paintTool)).toBe(true);
    pressButton(fillMessages.colorNumber(2));
    expect(isPressed(fillMessages.colorNumber(2))).toBe(true);

    clickOn(app.tile(0, 3));

    expect(paletteIndexOf(app.tile(0, 3))).toBe(2);
  });

  test("ペイントの道具でマスをなぞると、通ったマスが連続して塗られる", () => {
    const app = openApp();
    pressButton(fillMessages.paintTool);
    pressButton(fillMessages.colorNumber(3));

    dragAcross([app.tile(0, 0), app.tile(0, 1), app.tile(0, 2), app.tile(0, 9)]);

    expect(paintedTiles(app, 0)).toEqual([0, 1, 2, 9]);
    expect(paletteIndexOf(app.tile(0, 9))).toBe(3);
  });

  test("「未塗り」の色でなぞると、塗られたマスが消える", () => {
    const app = openApp();
    pressButton(fillMessages.paintTool);
    pressButton(fillMessages.colorNumber(1));
    dragAcross([app.tile(0, 0), app.tile(0, 1)]);
    pressButton(fillMessages.unpainted);

    dragAcross([app.tile(0, 1)]);

    expect(paintedTiles(app, 0)).toEqual([0]);
  });

  test("ボタンを押さずに通っただけのマスは、塗られない", () => {
    const app = openApp();
    pressButton(fillMessages.paintTool);
    pressButton(fillMessages.colorNumber(1));

    dragOver(app.tile(0, 5), { buttons: 0 });

    expect(paintedTiles(app, 0)).toEqual([]);
  });
});

describe("壁", () => {
  const withWalls = (): RenderedApp => {
    const app = openApp();
    enablePlugin(wallsMessages.label);
    pressButton(wallsMessages.drawTool);
    return app;
  };

  test("辺をなぞると壁が引かれ、もう一度なぞると壁が消える", () => {
    const app = withWalls();

    dragAcross([app.edge(0, 4), app.edge(0, 5), app.edge(0, 6)]);
    expect(app.wallEdges(0)).toEqual([4, 5, 6]);

    dragAcross([app.edge(0, 5), app.edge(0, 6)]);
    expect(app.wallEdges(0)).toEqual([4]);
  });

  test("壁のない辺から始めてなぞると、途中の壁のある辺は消さずに壁を引く", () => {
    const app = withWalls();
    clickOn(app.edge(0, 5));

    dragAcross([app.edge(0, 4), app.edge(0, 5), app.edge(0, 6)]);

    expect(app.wallEdges(0)).toEqual([4, 5, 6]);
  });

  test("マスのメニューの辺のボタンで、そのマスの辺に壁を引ける", () => {
    const app = withWalls();
    const popover = openCellMenu(app, 24);

    fireEvent.click(within(popover).getByRole("button", { name: wallsMessages.sides.top }));

    expect(app.wallEdges(0)).toEqual([24]);
  });

  test("辺を 1 回押すと壁が付き、もう一度押すと壁が消える", () => {
    const app = withWalls();

    clickOn(app.edge(0, 8));
    expect(app.wallEdges(0)).toEqual([8]);

    clickOn(app.edge(0, 8));
    expect(app.wallEdges(0)).toEqual([]);
  });
});

describe("キャラ", () => {
  const withPieces = (): RenderedApp => {
    const app = openApp();
    enablePlugin(piecesMessages.label);
    pressSetting(settingsMessages.emptyContents);
    pressButton(piecesMessages.placeTool);
    return app;
  };

  const pieceKeys = (app: RenderedApp): number[] =>
    Array.from(app.board(0).querySelectorAll("[data-badge]"), (badge) =>
      Number(badge.closest<HTMLElement>("[data-tile]")?.dataset.tile),
    );

  test("空の盤面のマスを押すと、選んだキャラが置かれる", () => {
    const app = withPieces();

    clickOn(app.tile(0, 24));

    expect(pieceKeys(app)).toEqual([24]);
  });

  test("キャラのバッジを別のマスへドラッグして離すと、キャラがそのマスへ動く", async () => {
    const app = withPieces();
    clickOn(app.tile(0, 24));

    await grabAndDrop(app.badge(0, 24), app.tile(0, 25));

    expect(pieceKeys(app)).toEqual([25]);
  });

  test("キャラを別のキャラの上にドラッグしても、2 つとも残る", async () => {
    const app = withPieces();
    clickOn(app.tile(0, 24));
    clickOn(app.tile(0, 25));

    await grabAndDrop(app.badge(0, 24), app.badge(0, 25));

    expect(pieceKeys(app)).toHaveLength(2);
  });

  test("バッジをつかむと、そのバッジの姿がポインタに付き、別のマスに重なると候補の印が付く", async () => {
    const app = withPieces();
    clickOn(app.tile(0, 24));

    const held = await grabWithPointer(app.badge(0, 24));
    const overlay = document.querySelector<HTMLElement>("[data-dnd-overlay]")!;
    expect(overlay.querySelectorAll("[data-badge]")).toHaveLength(1);
    await held.moveOver(app.tile(0, 25));

    expect(app.tile(0, 25).dataset.marks).toContain("candidate");
    await held.moveOutsideBoard();
    await held.drop();
    expect(pieceKeys(app)).toEqual([24]);
    expect(app.board(0).querySelector('[data-marks~="candidate"]')).toBeNull();
  });

  test("キャラのバッジは、つかめる印が付く", () => {
    const app = withPieces();
    clickOn(app.tile(0, 24));

    expect(app.badge(0, 24).hasAttribute("data-grabbable")).toBe(true);
  });

  test("バッジをつかんで、元のマスで離すと、キャラが外れる", async () => {
    const app = withPieces();
    clickOn(app.tile(0, 24));

    await grabAndDrop(app.badge(0, 24), app.tile(0, 24));

    expect(pieceKeys(app)).toEqual([]);
  });

  test("キャラを置く操作と動かす操作は、それぞれ別の履歴の 1 歩になる", async () => {
    const app = withPieces();
    clickOn(app.tile(0, 24));
    await grabAndDrop(app.badge(0, 24), app.tile(0, 25));

    pressButton(headerMessages.undo);
    expect(pieceKeys(app)).toEqual([24]);

    pressButton(headerMessages.undo);
    expect(pieceKeys(app)).toEqual([]);
  });

  test("「中身なし」を有効にすると、盤面にマスの中身 (アイコンの画像) が出ない", () => {
    const app = openApp();
    expect(tileContentsIn(app.board(0)).length).toBeGreaterThan(0);

    pressSetting(settingsMessages.emptyContents);

    expect(tileContentsIn(app.board(0))).toEqual([]);
  });
});

describe("形の編集", () => {
  const withShapeLayout = (): RenderedApp => {
    const app = openApp();
    openSettings();
    chooseRadio(settingsMessages.layoutMode.shape);
    closeSettings();
    pressButton(layoutShapeMessages.editTool);
    return app;
  };

  const tileCount = (app: RenderedApp): number =>
    app.board(0).querySelectorAll("[data-tile]").length;

  test("形を選んでいない間は、形を編集する道具が出ない", () => {
    openApp();

    expect(
      within(document.body).queryByRole("button", { name: layoutShapeMessages.editTool }),
    ).toBeNull();
  });

  test("欠けたマスも、単位マスの対象としては残る", () => {
    const app = withShapeLayout();
    const units = app.board(0).querySelectorAll("[data-unit]").length;
    dragAcross([app.unit(0, 0)]);

    expect(app.board(0).querySelectorAll("[data-unit]").length).toBe(units);
    expect(app.board(0).querySelectorAll("[data-unit]:not([data-present])").length).toBe(1);
  });

  test("単位マスをなぞると、そのマスが欠け、盤面のマスが減る", () => {
    const app = withShapeLayout();
    const before = tileCount(app);

    dragAcross([app.unit(0, 0), app.unit(0, 1), app.unit(0, 2)]);

    expect(tileCount(app)).toBe(before - 3);
  });

  test("欠けたマスから始めてなぞると、なぞったマスが戻る", () => {
    const app = withShapeLayout();
    const before = tileCount(app);
    dragAcross([app.unit(0, 0), app.unit(0, 1)]);

    dragAcross([app.unit(0, 0), app.unit(0, 1), app.unit(0, 2)]);

    expect(tileCount(app)).toBe(before);
  });

  test("設定の「外形」の格子をなぞっても、マスの入り切りができる", () => {
    const app = withShapeLayout();
    const before = tileCount(app);
    openSettings();
    const outline = within(document.body).getByRole("group", { name: layoutShapeMessages.outline });
    const cells = within(outline).getAllByRole("button");

    dragAcross([cells[0]!, cells[1]!, cells[2]!]);

    expect(tileCount(app)).toBe(before - 3);
    expect(cells.slice(0, 3).map((cell) => cell.getAttribute("aria-pressed"))).toEqual([
      "false",
      "false",
      "false",
    ]);
    expect(cells[3]!.getAttribute("aria-pressed")).toBe("true");
  });
});

describe("マスのメニュー", () => {
  test("メニューのボタンを押すと開き、中に各機能の欄が出る", () => {
    const app = openApp();
    const popover = openCellMenu(app, 12);

    expect(popover.hasAttribute("data-popover-open")).toBe(true);
    expect(within(popover).getByRole("button", { name: fillActionsMessages.run })).toBeDefined();
  });

  test("塗るボタンは、文字のラベルを持つ操作で、メニューの最後に置く", () => {
    const app = openApp();
    const buttons = within(openCellMenu(app, 12)).getAllByRole("button");
    const run = buttons.at(-1)!;

    expect(run.textContent).toBe(fillActionsMessages.run);
    expect(run.getAttribute("aria-label") ?? run.textContent).toBe(fillActionsMessages.run);
    expect(buttons.filter((button) => button.textContent === fillActionsMessages.run)).toEqual([
      run,
    ]);
  });

  test("色の見本は、読み上げの名前を残し、ツールチップを出さない", () => {
    const app = openApp();
    const popover = openCellMenu(app, 12);

    for (const name of [fillActionsMessages.unpainted, fillActionsMessages.colorNumber(1)]) {
      expect(tooltipsShownBy(within(popover).getByRole("button", { name }))).toEqual([]);
    }
  });

  test("メニューの区切りは、見出しを持たない", () => {
    const app = openApp();

    expect(within(openCellMenu(app, 12)).queryAllByRole("region")).toEqual([]);
  });

  test("メニューを開く前には、中身が描かれない", () => {
    const app = openApp();

    expect(
      within(app.tile(0, 12)).queryByRole("button", { name: fillActionsMessages.run }),
    ).toBeNull();
  });

  test("色を選んで「塗る」を押すと、そのマスが塗られ、メニューが閉じる", () => {
    const app = openApp();
    const popover = openCellMenu(app, 12);
    fireEvent.click(
      within(popover).getByRole("button", { name: fillActionsMessages.colorNumber(2) }),
    );

    fireEvent.click(within(popover).getByRole("button", { name: fillActionsMessages.run }));

    expect(paletteIndexOf(app.tile(0, 12))).toBe(2);
    expect(popover.hasAttribute("data-popover-open")).toBe(false);
    expect(within(popover).queryByRole("button", { name: fillActionsMessages.run })).toBeNull();
  });

  test("メニューの中の操作は、盤面の道具のクリックとして扱われない", () => {
    const app = openApp();
    const popover = openCellMenu(app, 12);

    fireEvent.click(
      within(popover).getByRole("button", { name: fillActionsMessages.colorNumber(1) }),
    );

    expect(paintedTiles(app, 0)).toEqual([]);
  });
});

describe("選択を待つマス (プロンプト)", () => {
  const pendingPick = (obstacles: number[][]) => ({
    turn: { completedRounds: 0, stage: 0, winner: 1, draft: [] },
    enforcement: "block",
    scoring: DEFAULT_SCORING,
    effectSetup: DEFAULT_EFFECT_SETUP,
    scores: [],
    obstacles,
    invincible: [],
    sameIcon: undefined,
    reset: { status: "dormant", holder: 0, rights: [] },
    champion: 0,
    pending: {
      team: 1,
      effects: { ...NO_EFFECTS, picksLeft: 1 },
      waiting: [],
    },
    batch: 0,
    log: [],
  });

  const shapesGameWithPendingPick = (): RenderedApp => {
    const shapes = builtinRegistry.pluginById("rule-shapes")!.tag!;
    return openApp((status) => ({
      ...withRuleTag(status, shapes),
      core: {
        ...withRuleTag(status, shapes).core,
        boardCount: 2,
        seedScope: "per-board",
        boardSize: 6,
      },
      sections: { [shapes]: pendingPick([[3, 9], []]) },
    }));
  };

  const promptTiles = (app: RenderedApp, boardIndex: number): number[] =>
    Array.from(app.board(boardIndex).querySelectorAll<HTMLElement>("[data-prompt]"), (tile) =>
      Number(tile.dataset.tile),
    );

  test("お邪魔の選択を待つ間、候補のマスだけが選べる印になる", () => {
    const app = shapesGameWithPendingPick();

    expect(promptTiles(app, 0)).toEqual([3, 9]);
    expect(promptTiles(app, 1)).toEqual([]);
  });

  test("印の付いたマスを押すと、そのお邪魔が消えて、選択待ちが終わる", () => {
    const app = shapesGameWithPendingPick();

    clickOn(app.tile(0, 9));

    expect(promptTiles(app, 0)).toEqual([]);
    expect(app.board(0).querySelectorAll("[data-marks~='obstacle']").length).toBe(1);
  });
});

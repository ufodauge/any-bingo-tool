import { concealMessages } from "@any-bingo/plugin-conceal/messages.ts";
import { fillMessages } from "@any-bingo/plugin-fill/messages.ts";
import { piecesMessages } from "@any-bingo/plugin-pieces/messages.ts";
// @vitest-environment jsdom
import { act, fireEvent, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vite-plus/test";

import {
  clickOn,
  closeSettings,
  enablePlugin,
  grabAndDrop,
  grabWithPointer,
  openApp,
  openSettings,
  paletteIndexOf,
  pressButton,
  stubBrowserBetweenTests,
  type RenderedApp,
} from "#/app/__tests__/domSupport.tsx";
import { gameStatusAtom } from "#/app/status.ts";
import { LONG_PRESS_MS } from "#/features/board/touchControls.ts";
import { settingsMessages } from "#/messages/settings.ts";
import { tileMoveMessages } from "#/messages/tileMove.ts";

stubBrowserBetweenTests();

const FROM = 24;
const TO = 25;
const OTHER = 26;

const handleOf = (tile: HTMLElement): HTMLElement | null =>
  tile.querySelector<HTMLElement>("[data-tile-handle]");

const grabHandle = (app: RenderedApp, key: number): HTMLElement => handleOf(app.tile(0, key))!;

const pieceKeys = (app: RenderedApp): number[] =>
  Array.from(app.board(0).querySelectorAll("[data-badge]"), (badge) =>
    Number(badge.closest<HTMLElement>("[data-tile]")?.dataset.tile),
  );

const withMovableTile = (): RenderedApp => {
  const app = openApp();
  enablePlugin(piecesMessages.label);
  pressButton(fillMessages.paintTool);
  pressButton("色 2");
  clickOn(app.tile(0, FROM));
  pressButton(piecesMessages.placeTool);
  clickOn(app.tile(0, FROM));
  return app;
};

const openHandleMenu = (app: RenderedApp, key: number): HTMLElement => {
  fireEvent.click(within(app.tile(0, key)).getByRole("button", { name: tileMoveMessages.handle }));
  return within(app.tile(0, key)).getByRole("group", { name: tileMoveMessages.carried });
};

describe("マスの取っ手", () => {
  test("何かが載っているマスにだけ、取っ手が出る", () => {
    const app = withMovableTile();

    expect(handleOf(app.tile(0, FROM))).not.toBeNull();
    expect(handleOf(app.tile(0, OTHER))).toBeNull();
  });

  test("種のアイコンがある盤面でも、塗りを動かせる", async () => {
    const app = openApp();
    pressButton(fillMessages.paintTool);
    pressButton("色 2");
    clickOn(app.tile(0, FROM));

    await grabAndDrop(grabHandle(app, FROM), app.tile(0, TO));

    expect(paletteIndexOf(app.tile(0, FROM))).toBe(0);
    expect(paletteIndexOf(app.tile(0, TO))).toBe(2);
  });

  test("取っ手を道具に関わらずドラッグすると、塗りとキャラが一緒に動く", async () => {
    const app = withMovableTile();

    await grabAndDrop(grabHandle(app, FROM), app.tile(0, TO));

    expect(paletteIndexOf(app.tile(0, FROM))).toBe(0);
    expect(paletteIndexOf(app.tile(0, TO))).toBe(2);
    expect(pieceKeys(app)).toEqual([TO]);
  });

  test("マスそのものを押すと、取っ手を使わずに今の道具が働く", () => {
    const app = openApp();

    clickOn(app.tile(0, OTHER));

    expect(paletteIndexOf(app.tile(0, OTHER))).not.toBe(0);
  });

  test("マスそのものをドラッグしても、動かない", async () => {
    const app = withMovableTile();
    pressButton(piecesMessages.placeTool);

    await grabAndDrop(app.tile(0, FROM), app.tile(0, TO));

    expect(pieceKeys(app)).toEqual([FROM]);
    expect(paletteIndexOf(app.tile(0, FROM))).toBe(2);
    expect(paletteIndexOf(app.tile(0, TO))).toBe(0);
  });

  test("動かす先が占められているときは、動かせない", async () => {
    const app = withMovableTile();
    pressButton(fillMessages.paintTool);
    clickOn(app.tile(0, OTHER));

    await grabAndDrop(grabHandle(app, FROM), app.tile(0, OTHER));

    expect(paletteIndexOf(app.tile(0, FROM))).toBe(2);
    expect(pieceKeys(app)).toEqual([FROM]);
  });

  test("動かす操作は、元に戻す 1 歩になる", async () => {
    const app = withMovableTile();
    await grabAndDrop(grabHandle(app, FROM), app.tile(0, TO));

    pressButton("元に戻す");

    expect(paletteIndexOf(app.tile(0, FROM))).toBe(2);
    expect(paletteIndexOf(app.tile(0, TO))).toBe(0);
    expect(pieceKeys(app)).toEqual([FROM]);
  });

  test("つかむと、動かすものの姿がポインタに付き、落とせるマスに重なると候補の印が付く", async () => {
    const app = withMovableTile();

    const held = await grabWithPointer(grabHandle(app, FROM));
    const overlay = document.querySelector<HTMLElement>("[data-dnd-overlay]")!;
    expect(overlay.children).toHaveLength(1);
    expect(overlay.querySelector("[data-badge], img")).not.toBeNull();
    expect(app.tile(0, FROM).hasAttribute("data-grabbed")).toBe(true);

    await held.moveOver(app.tile(0, TO));
    expect(app.tile(0, TO).dataset.marks).toContain("candidate");
    expect(app.tile(0, OTHER).dataset.marks ?? "").not.toContain("candidate");
    await held.drop();
  });

  test("占められたマスの上では、候補の印が付かない", async () => {
    const app = withMovableTile();
    pressButton(fillMessages.paintTool);
    clickOn(app.tile(0, OTHER));

    const held = await grabWithPointer(grabHandle(app, FROM));
    await held.moveOver(app.tile(0, OTHER));

    expect(app.tile(0, OTHER).dataset.marks ?? "").not.toContain("candidate");
    await held.drop();
  });

  test("盤面の外で離すと、何も動かず、姿も候補の印も残らない", async () => {
    const app = withMovableTile();
    const held = await grabWithPointer(grabHandle(app, FROM));
    await held.moveOver(app.tile(0, TO));
    await held.moveOutsideBoard();
    await held.drop();

    expect(paletteIndexOf(app.tile(0, FROM))).toBe(2);
    expect(pieceKeys(app)).toEqual([FROM]);
    expect(document.querySelector("[data-dnd-overlay]")?.children ?? []).toHaveLength(0);
    expect(app.board(0).querySelector('[data-marks~="candidate"]')).toBeNull();
  });

  test("Esc で中断すると、何も動かない", async () => {
    const app = withMovableTile();
    const held = await grabWithPointer(grabHandle(app, FROM));
    await held.moveOver(app.tile(0, TO));
    await held.cancelWithEscape();
    await held.drop();

    expect(paletteIndexOf(app.tile(0, TO))).toBe(0);
    expect(pieceKeys(app)).toEqual([FROM]);
    expect(app.board(0).querySelector('[data-marks~="candidate"]')).toBeNull();
  });

  test("ルールを選んでいても、取っ手が出る", () => {
    const app = openApp((status) => ({
      ...status,
      core: { ...status.core, boardSize: 3, boardCount: 2, ruleTag: 0 },
    }));
    expect(handleOf(app.tile(0, 0))).toBeNull();
    pressButton(fillMessages.paintTool);
    pressButton("色 2");
    clickOn(app.tile(0, 0));

    expect(handleOf(app.tile(0, 0))).not.toBeNull();
  });
});

describe("取っ手のメニュー", () => {
  test("取っ手を押すと、動かすものを選ぶトグルが開く", () => {
    const app = withMovableTile();

    const group = openHandleMenu(app, FROM);

    expect(within(group).getByRole("button", { name: piecesMessages.label })).toBeTruthy();
    expect(within(group).getByRole("button", { name: "塗り" })).toBeTruthy();
    expect(within(group).getByRole("button", { name: "塗り" }).getAttribute("aria-pressed")).toBe(
      "true",
    );
  });

  test("キャラを動かさないものに選ぶと、塗りだけが動き、キャラは元のマスに残る", async () => {
    const app = withMovableTile();
    const group = openHandleMenu(app, FROM);
    fireEvent.click(within(group).getByRole("button", { name: piecesMessages.label }));

    await grabAndDrop(grabHandle(app, FROM), app.tile(0, TO));

    expect(paletteIndexOf(app.tile(0, FROM))).toBe(0);
    expect(paletteIndexOf(app.tile(0, TO))).toBe(2);
    expect(pieceKeys(app)).toEqual([FROM]);
  });

  test("選んだ内容は URL に入り、設定の画面の同じトグルにも反映される", () => {
    const app = withMovableTile();
    const group = openHandleMenu(app, FROM);
    fireEvent.click(within(group).getByRole("button", { name: piecesMessages.label }));

    expect(app.store.get(gameStatusAtom).core.keptTags).toHaveLength(1);
    openSettings();
    const row = within(document.body)
      .getAllByRole("button", { name: tileMoveMessages.carry })
      .map((button) => button.getAttribute("aria-pressed"));
    expect(row).toContain("false");
    closeSettings();
  });
});

describe("機能のそばの設定", () => {
  const featureGroup = () =>
    within(document.body).getByRole("group", { name: settingsMessages.features.group });

  test("マスに付く機能の行に、マスと一緒に動かすトグルが出るのは、オンのときだけ", () => {
    openApp();
    openSettings();
    const piecesRow = () =>
      within(featureGroup()).queryAllByRole("button", { name: tileMoveMessages.carry });
    const before = piecesRow().length;

    fireEvent.click(within(featureGroup()).getByRole("checkbox", { name: piecesMessages.label }));

    expect(piecesRow()).toHaveLength(before + 1);
    fireEvent.click(within(featureGroup()).getByRole("checkbox", { name: piecesMessages.label }));
    expect(piecesRow()).toHaveLength(before);
  });

  test("機能に紐づく設定は、その機能の行に出る", () => {
    openApp();
    openSettings();
    expect(
      within(featureGroup()).queryByRole("group", { name: concealMessages.boards }),
    ).toBeNull();

    fireEvent.click(within(featureGroup()).getByRole("checkbox", { name: concealMessages.label }));

    expect(
      within(featureGroup()).getByRole("group", { name: concealMessages.boards }),
    ).toBeTruthy();
  });
});

describe("タッチの長押し", () => {
  const TOUCH = { pointerId: 7, pointerType: "touch", isPrimary: true, button: 0, buttons: 1 };

  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const press = (tile: HTMLElement): void => {
    act(() => {
      fireEvent.pointerDown(tile, TOUCH);
    });
  };
  const lift = (tile: HTMLElement): void => {
    act(() => {
      fireEvent.pointerUp(tile, { ...TOUCH, buttons: 0 });
      fireEvent.click(tile);
    });
  };
  const wait = (ms: number): void => {
    act(() => {
      vi.advanceTimersByTime(ms);
    });
  };

  test("長押しすると、そのマスの取っ手とメニューのボタンが出て、道具は働かない", () => {
    const app = withMovableTile();
    const tile = app.tile(0, FROM);
    const before = paletteIndexOf(tile);
    expect(tile.hasAttribute("data-controls-shown")).toBe(false);

    press(tile);
    wait(LONG_PRESS_MS);
    lift(tile);

    expect(tile.hasAttribute("data-controls-shown")).toBe(true);
    expect(tile.querySelector("[data-tile-handle]")).not.toBeNull();
    expect(tile.querySelectorAll("[data-tile-control]").length).toBeGreaterThanOrEqual(2);
    expect(paletteIndexOf(tile)).toBe(before);
  });

  test("長押しでないタップは、今の道具の操作のまま", () => {
    const app = openApp();
    const tile = app.tile(0, OTHER);

    press(tile);
    wait(LONG_PRESS_MS / 5);
    lift(tile);

    expect(paletteIndexOf(tile)).not.toBe(0);
    expect(tile.hasAttribute("data-controls-shown")).toBe(false);
  });

  test("押している間に動くと、長押しにならない", () => {
    const app = withMovableTile();
    const tile = app.tile(0, FROM);

    press(tile);
    act(() => {
      fireEvent.pointerMove(tile, { ...TOUCH, clientX: 200, clientY: 200 });
    });
    wait(LONG_PRESS_MS);

    expect(tile.hasAttribute("data-controls-shown")).toBe(false);
  });

  test("ほかのマスを触ると、前のマスの操作は消える", () => {
    const app = withMovableTile();
    const tile = app.tile(0, FROM);
    press(tile);
    wait(LONG_PRESS_MS);
    lift(tile);

    press(app.tile(0, OTHER));
    lift(app.tile(0, OTHER));

    expect(tile.hasAttribute("data-controls-shown")).toBe(false);
  });

  test("少し時間がたつと、操作は消える", () => {
    const app = withMovableTile();
    const tile = app.tile(0, FROM);
    press(tile);
    wait(LONG_PRESS_MS);
    lift(tile);

    wait(10_000);

    expect(tile.hasAttribute("data-controls-shown")).toBe(false);
  });

  test("マウスの押下は、長押しとして扱わない", () => {
    const app = withMovableTile();
    const tile = app.tile(0, FROM);

    act(() => {
      fireEvent.pointerDown(tile, { ...TOUCH, pointerType: "mouse" });
    });
    wait(LONG_PRESS_MS * 2);

    expect(tile.hasAttribute("data-controls-shown")).toBe(false);
  });
});

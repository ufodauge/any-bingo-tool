import { fillMessages } from "@any-bingo/plugin-fill/messages.ts";
import { moveTilesMessages } from "@any-bingo/plugin-move-tiles/messages.ts";
import { piecesMessages } from "@any-bingo/plugin-pieces/messages.ts";
// @vitest-environment jsdom
import { fireEvent, within } from "@testing-library/react";
import { describe, expect, test } from "vite-plus/test";

import {
  clickOn,
  closeSettings,
  grabAndDrop,
  grabWithPointer,
  enablePlugin,
  openApp,
  openSettings,
  paletteIndexOf,
  pressButton,
  stubBrowserBetweenTests,
  type RenderedApp,
} from "#/app/__tests__/domSupport.tsx";
import { settingsMessages } from "#/messages/settings.ts";

stubBrowserBetweenTests();

const FROM = 24;
const TO = 25;
const OTHER = 26;

const pieceKeys = (app: RenderedApp): number[] =>
  Array.from(app.board(0).querySelectorAll("[data-badge]"), (badge) =>
    Number(badge.closest<HTMLElement>("[data-tile]")?.dataset.tile),
  );

const toolButtons = (): HTMLElement[] =>
  within(document.body)
    .queryAllByRole("button", { name: moveTilesMessages.tool })
    .filter((button) => button.closest("dialog") === null);

const withMovableTile = (): RenderedApp => {
  const app = openApp();
  enablePlugin(settingsMessages.emptyContents);
  enablePlugin(piecesMessages.label);
  enablePlugin(moveTilesMessages.label);
  pressButton(fillMessages.paintTool);
  pressButton("色 2");
  clickOn(app.tile(0, FROM));
  pressButton(piecesMessages.placeTool);
  clickOn(app.tile(0, FROM));
  pressButton(moveTilesMessages.tool);
  return app;
};

const chooseCarried = (label: string): void => {
  openSettings();
  const group = within(document.body).getByRole("group", { name: moveTilesMessages.carried });
  fireEvent.click(within(group).getByRole("button", { name: label }));
  closeSettings();
};

describe("マスを動かす", () => {
  test("中身なしにしないと、道具が出ない", () => {
    openApp();

    expect(toolButtons()).toHaveLength(0);
    enablePlugin(moveTilesMessages.label);
    expect(toolButtons()).toHaveLength(0);

    enablePlugin(settingsMessages.emptyContents);
    enablePlugin(moveTilesMessages.label);

    expect(toolButtons()).toHaveLength(1);
  });

  test("塗りとキャラが載ったマスを、空いたマスへ動かすと、全部が一緒に動く", async () => {
    const app = withMovableTile();

    await grabAndDrop(app.tile(0, FROM), app.tile(0, TO));

    expect(paletteIndexOf(app.tile(0, FROM))).toBe(0);
    expect(paletteIndexOf(app.tile(0, TO))).toBe(2);
    expect(pieceKeys(app)).toEqual([TO]);
  });

  test("動かす先が占められているときは、動かせない", async () => {
    const app = withMovableTile();
    pressButton(fillMessages.paintTool);
    clickOn(app.tile(0, OTHER));
    pressButton(moveTilesMessages.tool);

    await grabAndDrop(app.tile(0, FROM), app.tile(0, OTHER));

    expect(paletteIndexOf(app.tile(0, FROM))).toBe(2);
    expect(pieceKeys(app)).toEqual([FROM]);
  });

  test("先のマスを空にすると、動かせるようになる", async () => {
    const app = withMovableTile();
    pressButton(fillMessages.paintTool);
    pressButton("色 1");
    clickOn(app.tile(0, OTHER));
    pressButton("色 2");
    pressButton(moveTilesMessages.tool);
    await grabAndDrop(app.tile(0, FROM), app.tile(0, OTHER));
    expect(pieceKeys(app)).toEqual([FROM]);

    pressButton(fillMessages.paintTool);
    pressButton("未塗り");
    clickOn(app.tile(0, OTHER));
    pressButton(moveTilesMessages.tool);
    await grabAndDrop(app.tile(0, FROM), app.tile(0, OTHER));

    expect(pieceKeys(app)).toEqual([OTHER]);
  });

  test("空いたマスから動かそうとしても、何も起きない", async () => {
    const app = withMovableTile();

    await grabAndDrop(app.tile(0, OTHER), app.tile(0, TO));

    expect(pieceKeys(app)).toEqual([FROM]);
  });

  test("マスを動かす操作は、元に戻す 1 歩になる", async () => {
    const app = withMovableTile();
    await grabAndDrop(app.tile(0, FROM), app.tile(0, TO));

    pressButton("元に戻す");

    expect(paletteIndexOf(app.tile(0, FROM))).toBe(2);
    expect(paletteIndexOf(app.tile(0, TO))).toBe(0);
    expect(pieceKeys(app)).toEqual([FROM]);
  });

  test("キャラを動かさないものに選ぶと、塗りだけが動き、キャラは元のマスに残る", async () => {
    const app = withMovableTile();
    chooseCarried(piecesMessages.label);

    await grabAndDrop(app.tile(0, FROM), app.tile(0, TO));

    expect(paletteIndexOf(app.tile(0, FROM))).toBe(0);
    expect(paletteIndexOf(app.tile(0, TO))).toBe(2);
    expect(pieceKeys(app)).toEqual([FROM]);
  });

  test("つかめるマスだけ、つかめる印が付く", () => {
    const app = withMovableTile();

    expect(app.tile(0, FROM).hasAttribute("data-grabbable")).toBe(true);
    expect(app.tile(0, OTHER).hasAttribute("data-grabbable")).toBe(false);
  });

  test("つかむと、選んだ機能だけの姿がポインタに付いて出て、落とせるマスに重なると候補の印が付く", async () => {
    const app = withMovableTile();

    const held = await grabWithPointer(app.tile(0, FROM));
    const overlay = document.querySelector<HTMLElement>("[data-dnd-overlay]")!;
    expect(overlay.children).toHaveLength(1);
    expect(overlay.querySelector("[data-badge], img")).not.toBeNull();
    expect(app.tile(0, FROM).hasAttribute("data-grabbed")).toBe(true);

    await held.moveOver(app.tile(0, TO));
    expect(app.tile(0, TO).dataset.marks).toContain("candidate");
    expect(app.tile(0, OTHER).dataset.marks ?? "").not.toContain("candidate");

    await held.moveOver(app.tile(0, FROM));
    expect(app.tile(0, FROM).dataset.marks ?? "").not.toContain("candidate");
    await held.drop();
  });

  test("占められたマスの上では、候補の印が付かない", async () => {
    const app = withMovableTile();
    pressButton(fillMessages.paintTool);
    clickOn(app.tile(0, OTHER));
    pressButton(moveTilesMessages.tool);

    const held = await grabWithPointer(app.tile(0, FROM));
    await held.moveOver(app.tile(0, OTHER));

    expect(app.tile(0, OTHER).dataset.marks ?? "").not.toContain("candidate");
    await held.drop();
  });

  test("盤面の外で離すと、何も動かず、姿も候補の印も残らない", async () => {
    const app = withMovableTile();
    const held = await grabWithPointer(app.tile(0, FROM));
    await held.moveOver(app.tile(0, TO));
    await held.moveOutsideBoard();
    await held.drop();

    expect(paletteIndexOf(app.tile(0, FROM))).toBe(2);
    expect(paletteIndexOf(app.tile(0, TO))).toBe(0);
    expect(pieceKeys(app)).toEqual([FROM]);
    expect(document.querySelector("[data-dnd-overlay]")?.children ?? []).toHaveLength(0);
    expect(app.board(0).querySelector('[data-marks~="candidate"]')).toBeNull();
  });

  test("Esc で中断すると、何も動かない", async () => {
    const app = withMovableTile();
    const held = await grabWithPointer(app.tile(0, FROM));
    await held.moveOver(app.tile(0, TO));
    await held.cancelWithEscape();
    await held.drop();

    expect(paletteIndexOf(app.tile(0, TO))).toBe(0);
    expect(pieceKeys(app)).toEqual([FROM]);
    expect(app.board(0).querySelector('[data-marks~="candidate"]')).toBeNull();
  });
});

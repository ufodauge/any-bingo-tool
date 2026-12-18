import { fillMessages } from "@any-bingo/plugin-fill/messages.ts";
import { moveTilesMessages } from "@any-bingo/plugin-move-tiles/messages.ts";
import { piecesMessages } from "@any-bingo/plugin-pieces/messages.ts";
// @vitest-environment jsdom
import { fireEvent, within } from "@testing-library/react";
import { describe, expect, test } from "vite-plus/test";

import {
  clickOn,
  closeSettings,
  dragAcross,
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

  test("塗りとキャラが載ったマスを、空いたマスへ動かすと、全部が一緒に動く", () => {
    const app = withMovableTile();

    dragAcross([app.tile(0, FROM), app.tile(0, TO)]);

    expect(paletteIndexOf(app.tile(0, FROM))).toBe(0);
    expect(paletteIndexOf(app.tile(0, TO))).toBe(2);
    expect(pieceKeys(app)).toEqual([TO]);
  });

  test("動かす先が占められているときは、動かせない", () => {
    const app = withMovableTile();
    pressButton(fillMessages.paintTool);
    clickOn(app.tile(0, OTHER));
    pressButton(moveTilesMessages.tool);

    dragAcross([app.tile(0, FROM), app.tile(0, OTHER)]);

    expect(paletteIndexOf(app.tile(0, FROM))).toBe(2);
    expect(pieceKeys(app)).toEqual([FROM]);
  });

  test("先のマスを空にすると、動かせるようになる", () => {
    const app = withMovableTile();
    pressButton(fillMessages.paintTool);
    pressButton("色 1");
    clickOn(app.tile(0, OTHER));
    pressButton("色 2");
    pressButton(moveTilesMessages.tool);
    dragAcross([app.tile(0, FROM), app.tile(0, OTHER)]);
    expect(pieceKeys(app)).toEqual([FROM]);

    pressButton(fillMessages.paintTool);
    pressButton("未塗り");
    clickOn(app.tile(0, OTHER));
    pressButton(moveTilesMessages.tool);
    dragAcross([app.tile(0, FROM), app.tile(0, OTHER)]);

    expect(pieceKeys(app)).toEqual([OTHER]);
  });

  test("空いたマスから動かそうとしても、何も起きない", () => {
    const app = withMovableTile();

    dragAcross([app.tile(0, OTHER), app.tile(0, TO)]);

    expect(pieceKeys(app)).toEqual([FROM]);
  });

  test("マスを動かす操作は、元に戻す 1 歩になる", () => {
    const app = withMovableTile();
    dragAcross([app.tile(0, FROM), app.tile(0, TO)]);

    pressButton("元に戻す");

    expect(paletteIndexOf(app.tile(0, FROM))).toBe(2);
    expect(paletteIndexOf(app.tile(0, TO))).toBe(0);
    expect(pieceKeys(app)).toEqual([FROM]);
  });

  test("キャラを動かさないものに選ぶと、塗りだけが動き、キャラは元のマスに残る", () => {
    const app = withMovableTile();
    chooseCarried(piecesMessages.label);

    dragAcross([app.tile(0, FROM), app.tile(0, TO)]);

    expect(paletteIndexOf(app.tile(0, FROM))).toBe(0);
    expect(paletteIndexOf(app.tile(0, TO))).toBe(2);
    expect(pieceKeys(app)).toEqual([FROM]);
  });

  test("つかめるマスだけ、つかめる印が付く", () => {
    const app = withMovableTile();

    expect(app.tile(0, FROM).hasAttribute("data-grabbable")).toBe(true);
    expect(app.tile(0, OTHER).hasAttribute("data-grabbable")).toBe(false);
  });

  test("つかんでいる間は、空いたマスに候補の印が付く", () => {
    const app = withMovableTile();

    fireEvent.pointerDown(app.tile(0, FROM), { button: 0, buttons: 1 });

    expect(app.tile(0, TO).dataset.marks).toContain("candidate");
    expect(app.tile(0, FROM).dataset.marks ?? "").not.toContain("candidate");
  });
});

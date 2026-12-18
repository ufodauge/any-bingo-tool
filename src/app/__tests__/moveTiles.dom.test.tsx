// @vitest-environment jsdom
import { fireEvent, within } from "@testing-library/react";
import { describe, expect, test } from "vite-plus/test";

import {
  clickOn,
  dragAcross,
  enablePlugin,
  openApp,
  paletteIndexOf,
  pressButton,
  stubBrowserBetweenTests,
  type RenderedApp,
} from "#/app/__tests__/domSupport.tsx";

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
    .queryAllByRole("button", { name: "マスを動かす" })
    .filter((button) => button.closest("dialog") === null);

const withMovableTile = (): RenderedApp => {
  const app = openApp();
  enablePlugin("中身なし");
  enablePlugin("キャラ");
  enablePlugin("マスを動かす");
  pressButton("ペイント");
  pressButton("色 2");
  clickOn(app.tile(0, FROM));
  pressButton("キャラ");
  clickOn(app.tile(0, FROM));
  pressButton("マスを動かす");
  return app;
};

describe("マスを動かす", () => {
  test("中身なしにしないと、道具が出ない", () => {
    openApp();

    expect(toolButtons()).toHaveLength(0);
    enablePlugin("マスを動かす");
    expect(toolButtons()).toHaveLength(0);

    enablePlugin("中身なし");
    enablePlugin("マスを動かす");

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
    pressButton("ペイント");
    clickOn(app.tile(0, OTHER));
    pressButton("マスを動かす");

    dragAcross([app.tile(0, FROM), app.tile(0, OTHER)]);

    expect(paletteIndexOf(app.tile(0, FROM))).toBe(2);
    expect(pieceKeys(app)).toEqual([FROM]);
  });

  test("先のマスを空にすると、動かせるようになる", () => {
    const app = withMovableTile();
    pressButton("ペイント");
    pressButton("色 1");
    clickOn(app.tile(0, OTHER));
    pressButton("色 2");
    pressButton("マスを動かす");
    dragAcross([app.tile(0, FROM), app.tile(0, OTHER)]);
    expect(pieceKeys(app)).toEqual([FROM]);

    pressButton("ペイント");
    pressButton("未塗り");
    clickOn(app.tile(0, OTHER));
    pressButton("マスを動かす");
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

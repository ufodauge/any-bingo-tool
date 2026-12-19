import { fillMessages } from "@any-bingo/plugin-fill/messages.ts";
// @vitest-environment jsdom
import { fireEvent, within } from "@testing-library/react";
import { afterEach, describe, expect, test } from "vite-plus/test";

import {
  dragAcross,
  openApp,
  paletteIndexOf,
  pressButton,
  stubBrowserBetweenTests,
  type RenderedApp,
} from "#/app/__tests__/domSupport.tsx";
import { headerMessages } from "#/messages/header.ts";
import { teamsMessages } from "#/messages/teams.ts";

stubBrowserBetweenTests();

const stops: (() => void)[] = [];

afterEach(() => {
  for (const stop of stops.splice(0)) stop();
});

const paintingApp = (): RenderedApp => {
  const app = openApp();
  stops.push(app.stopShortcuts);
  pressButton(fillMessages.paintTool);
  pressButton(fillMessages.colorNumber(1));
  return app;
};

const pressKey = (init: KeyboardEventInit, target: Window | Element = window): void => {
  fireEvent.keyDown(target, init);
};

const isDisabled = (name: string): boolean =>
  (within(document.body).getByRole("button", { name }) as HTMLButtonElement).disabled;

describe("元に戻す・やり直す (ボタン)", () => {
  test("操作する前は、元に戻すもやり直すも押せない", () => {
    paintingApp();

    expect(isDisabled(headerMessages.undo)).toBe(true);
    expect(isDisabled(headerMessages.redo)).toBe(true);
  });

  test("ドラッグで塗った複数のマスは、元に戻すボタン 1 回で全部戻る", () => {
    const app = paintingApp();
    dragAcross([app.tile(0, 0), app.tile(0, 1), app.tile(0, 2)]);
    expect(isDisabled(headerMessages.undo)).toBe(false);

    pressButton(headerMessages.undo);

    expect([0, 1, 2].map((key) => paletteIndexOf(app.tile(0, key)))).toEqual([0, 0, 0]);
    expect(isDisabled(headerMessages.undo)).toBe(true);
    expect(isDisabled(headerMessages.redo)).toBe(false);
  });

  test("やり直すボタンで、元に戻した塗りが戻る", () => {
    const app = paintingApp();
    dragAcross([app.tile(0, 0), app.tile(0, 1)]);
    pressButton(headerMessages.undo);

    pressButton(headerMessages.redo);

    expect([0, 1].map((key) => paletteIndexOf(app.tile(0, key)))).toEqual([1, 1]);
    expect(isDisabled(headerMessages.redo)).toBe(true);
  });

  test("別々のドラッグは、元に戻すボタンで 1 つずつ戻る", () => {
    const app = paintingApp();
    dragAcross([app.tile(0, 0), app.tile(0, 1)]);
    dragAcross([app.tile(0, 5), app.tile(0, 6)]);

    pressButton(headerMessages.undo);

    expect([0, 1, 5, 6].map((key) => paletteIndexOf(app.tile(0, key)))).toEqual([1, 1, 0, 0]);
  });
});

describe("元に戻す・やり直す (キーボードの割り当て)", () => {
  test("Ctrl+Z で元に戻り、Ctrl+Shift+Z でやり直せる", () => {
    const app = paintingApp();
    dragAcross([app.tile(0, 3), app.tile(0, 4)]);

    pressKey({ key: "z", ctrlKey: true });
    expect([3, 4].map((key) => paletteIndexOf(app.tile(0, key)))).toEqual([0, 0]);

    pressKey({ key: "Z", ctrlKey: true, shiftKey: true });
    expect([3, 4].map((key) => paletteIndexOf(app.tile(0, key)))).toEqual([1, 1]);
  });

  test("Ctrl+Y でもやり直せる", () => {
    const app = paintingApp();
    dragAcross([app.tile(0, 3)]);
    pressKey({ key: "z", ctrlKey: true });

    pressKey({ key: "y", ctrlKey: true });

    expect(paletteIndexOf(app.tile(0, 3))).toBe(1);
  });

  test("Cmd+Z (meta) でも元に戻る", () => {
    const app = paintingApp();
    dragAcross([app.tile(0, 3)]);

    pressKey({ key: "z", metaKey: true });

    expect(paletteIndexOf(app.tile(0, 3))).toBe(0);
  });

  test("文字を入力する欄の中では、Ctrl+Z で盤面は元に戻らない", () => {
    const app = paintingApp();
    dragAcross([app.tile(0, 3)]);
    const memberName = within(document.body).getAllByRole("textbox", {
      name: teamsMessages.memberName,
    })[0]!;

    pressKey({ key: "z", ctrlKey: true }, memberName);

    expect(paletteIndexOf(app.tile(0, 3))).toBe(1);
  });

  test("Ctrl を押していない z では、元に戻らない", () => {
    const app = paintingApp();
    dragAcross([app.tile(0, 3)]);

    pressKey({ key: "z" });

    expect(paletteIndexOf(app.tile(0, 3))).toBe(1);
  });
});

describe("操作の一貫性", () => {
  test("元に戻したあとに新しく塗ると、やり直しはできなくなる", () => {
    const app = paintingApp();
    dragAcross([app.tile(0, 3)]);
    pressButton(headerMessages.undo);

    dragAcross([app.tile(0, 7)]);

    expect(isDisabled(headerMessages.redo)).toBe(true);
  });
});

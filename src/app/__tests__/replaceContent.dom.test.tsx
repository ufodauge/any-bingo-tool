import { replaceContentMessages } from "@any-bingo/plugin-replace-content/messages.ts";
// @vitest-environment jsdom
import { fireEvent, within } from "@testing-library/react";
import { describe, expect, test } from "vite-plus/test";

import {
  enablePlugin,
  lastRevealedElement,
  openApp,
  openCellMenu,
  stubBrowserBetweenTests,
  type RenderedApp,
} from "#/app/__tests__/domSupport.tsx";

stubBrowserBetweenTests();

const KEY = 12;
const OTHER_KEY = 13;

const marksOf = (tile: HTMLElement): string[] => (tile.dataset.marks ?? "").split(" ");

const pressInCellMenu = (app: RenderedApp, labels: readonly string[]): void => {
  const menu = within(openCellMenu(app, KEY));
  for (const label of labels) fireEvent.click(menu.getByRole("button", { name: label }));
};

describe("アイコンの上書き", () => {
  test("上書きしたマスにだけ印が出て、元のアイコンに戻すと消える", () => {
    const app = openApp();
    enablePlugin(replaceContentMessages.label);

    pressInCellMenu(app, [replaceContentMessages.random, replaceContentMessages.run]);

    expect(marksOf(app.tile(0, KEY))).toContain("replaced");
    expect(marksOf(app.tile(0, OTHER_KEY))).not.toContain("replaced");

    pressInCellMenu(app, [replaceContentMessages.clear]);

    expect(marksOf(app.tile(0, KEY))).not.toContain("replaced");
  });

  test("ランダムに選ぶと、選ばれた候補が見える位置に来る", () => {
    const app = openApp();
    enablePlugin(replaceContentMessages.label);

    pressInCellMenu(app, [replaceContentMessages.random]);

    const revealed = lastRevealedElement();
    expect(revealed?.getAttribute("aria-pressed")).toBe("true");
    expect(revealed?.closest("[popover]")).not.toBeNull();
  });
});

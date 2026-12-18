import { concealMessages } from "@any-bingo/plugin-conceal/messages.ts";
import { piecesMessages } from "@any-bingo/plugin-pieces/messages.ts";
// @vitest-environment jsdom
import { fireEvent, within } from "@testing-library/react";
import { describe, expect, test } from "vite-plus/test";

import {
  clickOn,
  closeSettings,
  enablePlugin,
  openApp,
  openSettings,
  pressButton,
  stubBrowserBetweenTests,
  type RenderedApp,
} from "#/app/__tests__/domSupport.tsx";

stubBrowserBetweenTests();

const KEY = 24;
const LABEL_FIELD = "キャラの文字";

const openMenuOf = (app: RenderedApp, key: number): HTMLElement => {
  const trigger = within(app.tile(0, key)).getByRole("button", { name: "マスのメニュー" });
  fireEvent.click(trigger);
  return document.getElementById(trigger.getAttribute("popovertarget")!)!;
};

const labelFieldOf = (app: RenderedApp): HTMLElement =>
  within(openMenuOf(app, KEY)).getByLabelText(LABEL_FIELD);

const typeLabel = (app: RenderedApp, text: string): void => {
  const field = labelFieldOf(app);
  fireEvent.change(field, { target: { value: text } });
  fireEvent.blur(field);
};

const badgeTextOf = (app: RenderedApp): string | undefined =>
  app.tile(0, KEY).querySelector("[class*='badge-text'], [class*='badgeText']")?.textContent ??
  undefined;

const withPiece = (): RenderedApp => {
  const app = openApp();
  enablePlugin(piecesMessages.label);
  pressButton(piecesMessages.placeTool);
  clickOn(app.tile(0, KEY));
  return app;
};

describe("キャラの文字", () => {
  test("マスのメニューで文字を入れると、バッジの下に出る", () => {
    const app = withPiece();
    expect(badgeTextOf(app)).toBeUndefined();

    typeLabel(app, "ひとり");

    expect(badgeTextOf(app)).toBe("ひとり");
  });

  test("入力しただけでは書き込まれず、確定 (フォーカスが外れる) で 1 手になる", () => {
    const app = withPiece();

    const field = labelFieldOf(app);
    for (const value of ["ひ", "ひと", "ひとり"]) fireEvent.change(field, { target: { value } });
    expect(badgeTextOf(app)).toBeUndefined();
    fireEvent.blur(field);
    expect(badgeTextOf(app)).toBe("ひとり");
    pressButton("元に戻す");

    expect(badgeTextOf(app)).toBeUndefined();
    expect(app.badge(0, KEY)).toBeTruthy();
  });

  test("Enter でも確定し、値が変わっていなければ書き込まない", () => {
    const app = withPiece();
    const field = labelFieldOf(app);
    fireEvent.change(field, { target: { value: "あ" } });
    fireEvent.keyDown(field, { key: "Enter" });
    expect(badgeTextOf(app)).toBe("あ");
    pressButton("元に戻す");
    expect(badgeTextOf(app)).toBeUndefined();
  });

  test("盤面を伏せているマスでは、文字を出さない", () => {
    const app = withPiece();
    typeLabel(app, "ひとり");
    enablePlugin("盤面を伏せる");
    expect(badgeTextOf(app)).toBe("ひとり");

    openSettings();
    pressButton(concealMessages.hideIconsLeft);
    closeSettings();

    expect(badgeTextOf(app)).toBeUndefined();
  });
});

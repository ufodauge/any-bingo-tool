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
  fireEvent.change(labelFieldOf(app), { target: { value: text } });
};

const badgeTextOf = (app: RenderedApp): string | undefined =>
  app.tile(0, KEY).querySelector("[class*='badge-text'], [class*='badgeText']")?.textContent ??
  undefined;

const withPiece = (): RenderedApp => {
  const app = openApp();
  enablePlugin("キャラ");
  pressButton("キャラ");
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

  test("続けて入力した文字は、元に戻す 1 手にまとまる", () => {
    const app = withPiece();

    const field = labelFieldOf(app);
    for (const value of ["ひ", "ひと", "ひとり"]) fireEvent.change(field, { target: { value } });
    pressButton("元に戻す");

    expect(badgeTextOf(app)).toBeUndefined();
    expect(app.badge(0, KEY)).toBeTruthy();
  });

  test("盤面を伏せているマスでは、文字を出さない", () => {
    const app = withPiece();
    typeLabel(app, "ひとり");
    enablePlugin("盤面を伏せる");
    expect(badgeTextOf(app)).toBe("ひとり");

    openSettings();
    pressButton("アイコンを隠す (左)");
    closeSettings();

    expect(badgeTextOf(app)).toBeUndefined();
  });
});

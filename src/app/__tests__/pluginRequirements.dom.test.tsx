// @vitest-environment jsdom
import { fireEvent, within } from "@testing-library/react";
import { describe, expect, test } from "vite-plus/test";

import {
  closeSettings,
  openApp,
  openSettings,
  pressButton,
  stubBrowserBetweenTests,
} from "#/app/__tests__/domSupport.tsx";

stubBrowserBetweenTests();

const openDialogs = (): HTMLElement[] =>
  Array.from(document.querySelectorAll<HTMLElement>("dialog[open]"));

const openPlanDialog = (): HTMLElement | undefined =>
  openDialogs().find((dialog) => within(dialog).queryByText("やめる") !== null);

const planDialog = (): HTMLElement => openPlanDialog()!;

const pluginToggle = (name: string): HTMLElement =>
  within(within(document.body).getByRole("group", { name: "機能" })).getByRole("button", {
    name,
  });

const pressToggle = (name: string): void => {
  fireEvent.click(pluginToggle(name));
};

const settingToggleOn = (name: string): boolean =>
  within(document.body)
    .getAllByRole("button", { name })
    .some((button) => button.getAttribute("aria-pressed") === "true");

const isOn = (name: string): boolean => pluginToggle(name).getAttribute("aria-pressed") === "true";

describe("前提がそろわないプラグインを有効にする", () => {
  test("押すと確認のダイアログが開き、有効にするプラグインと合わせる設定を並べる", () => {
    openApp();
    openSettings();

    pressToggle("マスを動かす");

    const dialog = within(planDialog());
    expect(dialog.getByText("有効にするプラグイン")).toBeTruthy();
    expect(dialog.getByText("マスを動かす")).toBeTruthy();
    expect(dialog.getByText("合わせる設定")).toBeTruthy();
    expect(dialog.getByText("中身なし")).toBeTruthy();
    expect(isOn("マスを動かす")).toBe(false);
  });

  test("まとめて有効にすると、プラグインと設定が一緒に有効になる", () => {
    openApp();
    openSettings();
    pressToggle("マスを動かす");

    pressButton("まとめて有効にする");

    expect(isOn("マスを動かす")).toBe(true);
    expect(settingToggleOn("中身なし")).toBe(true);
  });

  test("やめると、何も変わらない", () => {
    openApp();
    openSettings();
    pressToggle("マスを動かす");

    pressButton("やめる");

    expect(isOn("マスを動かす")).toBe(false);
    expect(settingToggleOn("中身なし")).toBe(false);
  });

  test("前提がそろっていれば、尋ねずに有効になる", () => {
    openApp();
    openSettings();

    pressToggle("縁どり");

    expect(isOn("縁どり")).toBe(true);
    expect(openPlanDialog()).toBeUndefined();
  });

  test("トグルのツールチップに、必要なものを出す", () => {
    openApp();
    openSettings();

    const tips = within(document.body).getAllByRole("tooltip", { hidden: true });

    expect(tips.map((tip) => tip.textContent)).toContain("マスを動かす: 必要: 中身なし");
  });
});

describe("他のプラグインが使う機能を切る", () => {
  test("一緒に使えなくなるプラグインを示し、まとめて無効にすると全部が切れる", () => {
    openApp();
    openSettings();
    expect(isOn("塗るメニュー")).toBe(true);

    pressToggle("塗り");

    const dialog = within(planDialog());
    expect(dialog.getByText("一緒に使えなくなるプラグイン")).toBeTruthy();
    expect(dialog.getByText("塗るメニュー")).toBeTruthy();
    pressButton("まとめて無効にする");

    expect(isOn("塗り")).toBe(false);
    expect(isOn("塗るメニュー")).toBe(false);
    closeSettings();
  });

  test("やめると、どれも切れない", () => {
    openApp();
    openSettings();
    pressToggle("塗り");

    pressButton("やめる");

    expect(isOn("塗り")).toBe(true);
    expect(isOn("塗るメニュー")).toBe(true);
  });

  test("使われていないプラグインは、尋ねずに切れる", () => {
    openApp();
    openSettings();
    pressToggle("縁どり");

    pressToggle("縁どり");

    expect(isOn("縁どり")).toBe(false);
    expect(openPlanDialog()).toBeUndefined();
  });
});

describe("選ばれているが前提がそろわないプラグイン", () => {
  const openBlocked = (): void => {
    openApp();
    openSettings();
    pressToggle("マスを動かす");
    pressButton("まとめて有効にする");
    fireEvent.click(within(document.body).getAllByRole("button", { name: "中身なし" })[0]!);
    expect(isOn("マスを動かす")).toBe(false);
    pressToggle("マスを動かす");
  };

  test("まとめて有効にすると、前提をそろえて使える", () => {
    openBlocked();

    pressButton("まとめて有効にする");

    expect(isOn("マスを動かす")).toBe(true);
    expect(settingToggleOn("中身なし")).toBe(true);
  });

  test("選ぶのをやめると、選んだ状態だけが消え、設定は変わらない", () => {
    openBlocked();

    pressButton("選ぶのをやめる");
    pressToggle("マスを動かす");

    expect(planDialog().textContent).not.toContain("選ぶのをやめる");
    expect(settingToggleOn("中身なし")).toBe(false);
  });

  test("閉じると、何も変わらない", () => {
    openBlocked();

    pressButton("やめる");

    expect(isOn("マスを動かす")).toBe(false);
    expect(settingToggleOn("中身なし")).toBe(false);
    pressToggle("マスを動かす");
    expect(planDialog().textContent).toContain("選ぶのをやめる");
  });
});

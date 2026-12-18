import { moveTilesMessages } from "@any-bingo/plugin-move-tiles/messages.ts";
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
import { ruleMessages } from "#/messages/rules.ts";
import { settingsMessages } from "#/messages/settings.ts";

stubBrowserBetweenTests();

const openDialogs = (): HTMLElement[] =>
  Array.from(document.querySelectorAll<HTMLElement>("dialog[open]"));

const openPlanDialog = (): HTMLElement | undefined =>
  openDialogs().find(
    (dialog) => within(dialog).queryByText(settingsMessages.requirements.cancel) !== null,
  );

const planDialog = (): HTMLElement => openPlanDialog()!;

const pluginToggle = (name: string): HTMLElement =>
  within(
    within(document.body).getByRole("group", { name: settingsMessages.features.group }),
  ).getByRole("button", {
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

    pressToggle(moveTilesMessages.label);

    const dialog = within(planDialog());
    expect(dialog.getByText(settingsMessages.requirements.enableTitle)).toBeTruthy();
    expect(dialog.getByText(moveTilesMessages.label)).toBeTruthy();
    expect(dialog.getByText(settingsMessages.requirements.settingsTitle)).toBeTruthy();
    expect(dialog.getByText(ruleMessages.conditions.emptyContents)).toBeTruthy();
    expect(isOn(moveTilesMessages.label)).toBe(false);
  });

  test("まとめて有効にすると、プラグインと設定が一緒に有効になる", () => {
    openApp();
    openSettings();
    pressToggle(moveTilesMessages.label);

    pressButton(settingsMessages.requirements.enableAll);

    expect(isOn(moveTilesMessages.label)).toBe(true);
    expect(settingToggleOn(settingsMessages.emptyContents)).toBe(true);
  });

  test("やめると、何も変わらない", () => {
    openApp();
    openSettings();
    pressToggle(moveTilesMessages.label);

    pressButton(settingsMessages.requirements.cancel);

    expect(isOn(moveTilesMessages.label)).toBe(false);
    expect(settingToggleOn(settingsMessages.emptyContents)).toBe(false);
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

    expect(tips.map((tip) => tip.textContent)).toContain(
      `${moveTilesMessages.label}: ${settingsMessages.requirements.toUse([ruleMessages.conditions.emptyContents])}`,
    );
  });
});

describe("他のプラグインが使う機能を切る", () => {
  test("一緒に使えなくなるプラグインを示し、まとめて無効にすると全部が切れる", () => {
    openApp();
    openSettings();
    expect(isOn("塗るメニュー")).toBe(true);

    pressToggle("塗り");

    const dialog = within(planDialog());
    expect(dialog.getByText(settingsMessages.requirements.disableTitle)).toBeTruthy();
    expect(dialog.getByText("塗るメニュー")).toBeTruthy();
    pressButton(settingsMessages.requirements.disableAll);

    expect(isOn("塗り")).toBe(false);
    expect(isOn("塗るメニュー")).toBe(false);
    closeSettings();
  });

  test("やめると、どれも切れない", () => {
    openApp();
    openSettings();
    pressToggle("塗り");

    pressButton(settingsMessages.requirements.cancel);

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
    pressToggle(moveTilesMessages.label);
    pressButton(settingsMessages.requirements.enableAll);
    fireEvent.click(
      within(document.body).getAllByRole("button", { name: settingsMessages.emptyContents })[0]!,
    );
    expect(isOn(moveTilesMessages.label)).toBe(false);
    pressToggle(moveTilesMessages.label);
  };

  test("まとめて有効にすると、前提をそろえて使える", () => {
    openBlocked();

    pressButton(settingsMessages.requirements.enableAll);

    expect(isOn(moveTilesMessages.label)).toBe(true);
    expect(settingToggleOn(settingsMessages.emptyContents)).toBe(true);
  });

  test("選ぶのをやめると、選んだ状態だけが消え、設定は変わらない", () => {
    openBlocked();

    pressButton(settingsMessages.requirements.deselect);
    pressToggle(moveTilesMessages.label);

    expect(planDialog().textContent).not.toContain(settingsMessages.requirements.deselect);
    expect(settingToggleOn(settingsMessages.emptyContents)).toBe(false);
  });

  test("閉じると、何も変わらない", () => {
    openBlocked();

    pressButton(settingsMessages.requirements.cancel);

    expect(isOn(moveTilesMessages.label)).toBe(false);
    expect(settingToggleOn(settingsMessages.emptyContents)).toBe(false);
    pressToggle(moveTilesMessages.label);
    expect(planDialog().textContent).toContain(settingsMessages.requirements.deselect);
  });
});

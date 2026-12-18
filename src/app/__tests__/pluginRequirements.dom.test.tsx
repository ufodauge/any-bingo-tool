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

const isOn = (name: string): boolean => pluginToggle(name).getAttribute("aria-pressed") === "true";

describe("前提がそろっているプラグインを有効にする", () => {
  test("前提がそろっていれば、尋ねずに有効になる", () => {
    openApp();
    openSettings();

    pressToggle("縁どり");

    expect(isOn("縁どり")).toBe(true);
    expect(openPlanDialog()).toBeUndefined();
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

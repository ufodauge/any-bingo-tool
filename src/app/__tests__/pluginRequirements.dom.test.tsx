import { fillActionsMessages } from "@any-bingo/plugin-fill-actions/messages.ts";
import { fillMessages } from "@any-bingo/plugin-fill/messages.ts";
import { outlineMessages } from "@any-bingo/plugin-outline/messages.ts";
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
  ).getByRole("checkbox", {
    name,
  });

const pressToggle = (name: string): void => {
  fireEvent.click(pluginToggle(name));
};

const isOn = (name: string): boolean => (pluginToggle(name) as HTMLInputElement).checked;

describe("前提がそろっているプラグインを有効にする", () => {
  test("前提がそろっていれば、尋ねずに有効になる", () => {
    openApp();
    openSettings();

    pressToggle(outlineMessages.label);

    expect(isOn(outlineMessages.label)).toBe(true);
    expect(openPlanDialog()).toBeUndefined();
  });
});

describe("他のプラグインが使う機能を切る", () => {
  test("一緒に使えなくなるプラグインを示し、まとめて無効にすると全部が切れる", () => {
    openApp();
    openSettings();
    expect(isOn(fillActionsMessages.label)).toBe(true);

    pressToggle(fillMessages.label);

    const dialog = within(planDialog());
    expect(dialog.getByText(settingsMessages.requirements.disableTitle)).toBeTruthy();
    expect(dialog.getByText(fillActionsMessages.label)).toBeTruthy();
    pressButton(settingsMessages.requirements.disableAll);

    expect(isOn(fillMessages.label)).toBe(false);
    expect(isOn(fillActionsMessages.label)).toBe(false);
    closeSettings();
  });

  test("やめると、どれも切れない", () => {
    openApp();
    openSettings();
    pressToggle(fillMessages.label);

    pressButton(settingsMessages.requirements.cancel);

    expect(isOn(fillMessages.label)).toBe(true);
    expect(isOn(fillActionsMessages.label)).toBe(true);
  });

  test("使われていないプラグインは、尋ねずに切れる", () => {
    openApp();
    openSettings();
    pressToggle(outlineMessages.label);

    pressToggle(outlineMessages.label);

    expect(isOn(outlineMessages.label)).toBe(false);
    expect(openPlanDialog()).toBeUndefined();
  });
});

import type { GameStatus } from "@any-bingo/engine/status.ts";
// @vitest-environment jsdom
import { concealMessages } from "@any-bingo/plugin-conceal/messages.ts";
import { fillActionsMessages } from "@any-bingo/plugin-fill-actions/messages.ts";
import { fillMessages } from "@any-bingo/plugin-fill/messages.ts";
import { othelloMessages } from "@any-bingo/plugin-rule-othello/messages.ts";
import { within } from "@testing-library/react";
import { describe, expect, test } from "vite-plus/test";

import {
  chooseRadio,
  closeSettings,
  isChecked,
  toggleFeature,
  openApp,
  openSettings,
  pressButton,
  stubBrowserBetweenTests,
} from "#/app/__tests__/domSupport.tsx";
import { builtinRegistry } from "#/app/registry.ts";
import { gameStatusAtom } from "#/app/status.ts";
import { ruleMessages } from "#/messages/rules.ts";
import { settingsMessages } from "#/messages/settings.ts";

stubBrowserBetweenTests();

const OTHELLO_TAG = builtinRegistry.pluginById("rule-othello")!.tag!;

const openDialog = () => document.querySelector<HTMLElement>("dialog[open]")!;

const planDialog = () => within(openDialog());

const chosenRuleTag = (app: ReturnType<typeof openApp>): number =>
  app.store.get(gameStatusAtom).core.ruleTag;

const fitsOthello = (status: GameStatus): GameStatus => ({
  ...status,
  core: { ...status.core, boardCount: 1, boardSize: 7 },
});

describe("ルールを選ぶときに、ルールが使わない機能を切る", () => {
  test("使わない機能が一緒にオフになる機能として並ぶ", () => {
    const app = openApp(fitsOthello);
    openSettings();

    chooseRadio(othelloMessages.label);

    expect(planDialog().getByText(settingsMessages.requirements.disableTitle)).toBeTruthy();
    expect(planDialog().getByText(fillActionsMessages.label)).toBeTruthy();
    expect(planDialog().queryByText(fillMessages.label)).toBeNull();
    expect(chosenRuleTag(app)).not.toBe(OTHELLO_TAG);
  });

  test("承認すると、ルールが選ばれ、使わない機能だけが切れる", () => {
    const app = openApp(fitsOthello);
    openSettings();
    chooseRadio(othelloMessages.label);

    pressButton(settingsMessages.requirements.rule.enableAll);

    expect(chosenRuleTag(app)).toBe(OTHELLO_TAG);
    expect(isChecked(fillActionsMessages.label)).toBe(false);
    expect(isChecked(fillMessages.label)).toBe(true);
  });

  test("閉じると、何も変わらない", () => {
    const app = openApp(fitsOthello);
    const before = app.store.get(gameStatusAtom);
    openSettings();
    chooseRadio(othelloMessages.label);

    pressButton(settingsMessages.requirements.cancel);

    expect(app.store.get(gameStatusAtom)).toEqual(before);
    expect(isChecked(fillActionsMessages.label)).toBe(true);
  });

  test("元に戻す 1 回で、ルールも切った機能も戻る", () => {
    const app = openApp(fitsOthello);
    const before = app.store.get(gameStatusAtom);
    openSettings();
    chooseRadio(othelloMessages.label);
    pressButton(settingsMessages.requirements.rule.enableAll);
    closeSettings();

    pressButton("元に戻す");

    expect(app.store.get(gameStatusAtom)).toEqual(before);
  });

  test("使わない機能が無く前提もそろっていれば、尋ねずに選ぶ", () => {
    const app = openApp(fitsOthello);
    openSettings();
    toggleFeature(fillActionsMessages.label);

    chooseRadio(othelloMessages.label);

    expect(chosenRuleTag(app)).toBe(OTHELLO_TAG);
    expect(document.querySelector("dialog[open]")?.textContent).not.toContain(
      settingsMessages.requirements.cancel,
    );
  });

  test("ルールを外しても、切った機能は戻らない", () => {
    const app = openApp(fitsOthello);
    openSettings();
    chooseRadio(othelloMessages.label);
    pressButton(settingsMessages.requirements.rule.enableAll);

    chooseRadio(ruleMessages.none);

    expect(chosenRuleTag(app)).toBe(0);
    expect(isChecked(fillActionsMessages.label)).toBe(false);
  });

  test("ルールが使う機能は切らず、使わない機能のトグルにツールチップで示す", () => {
    openApp(fitsOthello);
    openSettings();
    chooseRadio(othelloMessages.label);
    pressButton(settingsMessages.requirements.rule.enableAll);

    const tips = within(document.body)
      .getAllByRole("tooltip", { hidden: true })
      .map((tip) => tip.textContent);

    expect(tips).toContain(`${fillActionsMessages.label}: ${ruleMessages.unusedByRule}`);
    expect(tips).not.toContain(`${concealMessages.label}: ${ruleMessages.unusedByRule}`);
  });
});

describe("ルールが使ってよい機能の宣言", () => {
  test("宣言した機能は、すべて登録されている", () => {
    const rules = builtinRegistry.plugins.filter((plugin) => plugin.slot === "rule");
    const declared = rules.flatMap((rule) => rule.allows ?? []);

    expect(declared.filter((id) => builtinRegistry.pluginById(id) === undefined)).toEqual([]);
  });
});

/// <reference types="node" />
// @vitest-environment jsdom
import { bingoMessages } from "@any-bingo/plugin-rule-bingo/messages.ts";
import { shapesMessages } from "@any-bingo/plugin-rule-shapes/messages.ts";
import { shapesPlugin } from "@any-bingo/plugin-rule-shapes/plugin.ts";
import { fireEvent, within } from "@testing-library/react";
import { describe, expect, test } from "vite-plus/test";

import {
  chooseRadio,
  closeSettings,
  openApp,
  openSettings,
  outermostDialog,
  pressButton,
  stubBrowserBetweenTests,
} from "#/app/__tests__/domSupport.tsx";
import { builtinRegistry } from "#/app/registry.ts";
import { gameStatusAtom } from "#/app/status.ts";
import { withRuleTag } from "#/app/statusEdits.ts";
import { commonMessages } from "#/messages/common.ts";
import { headerMessages } from "#/messages/header.ts";
import { ruleMessages } from "#/messages/rules.ts";
import { settingsMessages } from "#/messages/settings.ts";

stubBrowserBetweenTests();

const settings = () => within(outermostDialog());

const BINGO_TAG = builtinRegistry.pluginById("rule-bingo")!.tag!;

const SHAPES_TAG = builtinRegistry.pluginById(shapesPlugin.id)!.tag!;

const openShapesSettings = (): void => {
  openApp((status) => ({
    ...withRuleTag(status, SHAPES_TAG),
    core: {
      ...withRuleTag(status, SHAPES_TAG).core,
      boardSize: 6,
      boardCount: 2,
      seedScope: "per-board",
    },
  }));
  openSettings();
};

const planDialog = () => within(outermostDialog());

const chosenRuleTag = (app: ReturnType<typeof openApp>): number =>
  app.store.get(gameStatusAtom).core.ruleTag;

describe("ルールの設定のまとまり", () => {
  test("選んだルールの設定は、ルールの名前の付いた 1 つのまとまりに入る", () => {
    openShapesSettings();

    const group = settings().getByRole("group", { name: shapesMessages.label });

    expect(group.getAttribute("data-slot-settings")).toBe("rule");
    expect(
      within(group).getByRole("group", { name: shapesMessages.shapeNames.triple }),
    ).toBeDefined();
  });

  test("ルールを選ばないと、ルールの設定のまとまりは出ない", () => {
    openApp();
    openSettings();

    expect(settings().queryByRole("group", { name: shapesMessages.label })).toBeNull();
  });
});

describe("ルールの選択", () => {
  test("条件に合わないルールを選ぶと、ルールは選ばずに確認のダイアログが出る", () => {
    const app = openApp();
    const before = chosenRuleTag(app);
    openSettings();

    chooseRadio(bingoMessages.label);

    expect(planDialog().getByText(settingsMessages.requirements.mismatches)).toBeDefined();
    expect(planDialog().getByText(ruleMessages.conditions.boardCount(2))).toBeDefined();
    expect(chosenRuleTag(app)).toBe(before);
  });

  test("承認すると、ルールが選ばれ、足りない条件が直る", () => {
    const app = openApp();
    openSettings();
    chooseRadio(bingoMessages.label);

    pressButton(settingsMessages.requirements.rule.enableAll);

    expect(chosenRuleTag(app)).toBe(BINGO_TAG);
    expect(app.store.get(gameStatusAtom).core.boardCount).toBe(2);
    expect(settings().queryByRole("button", { name: ruleMessages.blocked })).toBeNull();
  });

  test("承認で変えた設定とルールは、元に戻すボタン 1 回で全部戻る", () => {
    const app = openApp();
    openSettings();
    chooseRadio(bingoMessages.label);
    const before = app.store.get(gameStatusAtom);
    pressButton(settingsMessages.requirements.rule.enableAll);
    closeSettings();

    pressButton(headerMessages.undo);

    expect(app.store.get(gameStatusAtom)).toEqual(before);
  });

  test("閉じると、何も変わらない", () => {
    const app = openApp();
    const before = app.store.get(gameStatusAtom);
    openSettings();
    chooseRadio(bingoMessages.label);

    pressButton(settingsMessages.requirements.cancel);

    expect(app.store.get(gameStatusAtom)).toEqual(before);
  });

  test("条件に合うルールは、ダイアログなしで選ばれる", () => {
    const app = openApp((status) => ({ ...status, core: { ...status.core, boardCount: 2 } }));
    openSettings();

    chooseRadio(bingoMessages.label);

    expect(chosenRuleTag(app)).toBe(BINGO_TAG);
    expect(settings().queryByText(settingsMessages.requirements.cancel)).toBeNull();
  });
});

describe("選ばれているが条件に合わなくなったルール", () => {
  const openBlocked = () => {
    const app = openApp((status) => withRuleTag(status, BINGO_TAG));
    openSettings();
    fireEvent.click(settings().getByRole("button", { name: ruleMessages.blocked }));
    return app;
  };

  test("警告のボタンを押すと、確認のダイアログが出る", () => {
    openBlocked();

    expect(planDialog().getByText(ruleMessages.conditions.boardCount(2))).toBeDefined();
    expect(planDialog().getByText(settingsMessages.requirements.rule.deselect)).toBeDefined();
  });

  test("承認すると、条件が直って警告が消える", () => {
    const app = openBlocked();

    pressButton(settingsMessages.requirements.rule.enableAll);

    expect(chosenRuleTag(app)).toBe(BINGO_TAG);
    expect(app.store.get(gameStatusAtom).core.boardCount).toBe(2);
    expect(settings().queryByRole("button", { name: ruleMessages.blocked })).toBeNull();
  });

  test("ルールを外すと、ルールなしになり設定は変わらない", () => {
    const app = openBlocked();
    const boards = app.store.get(gameStatusAtom).core.boardCount;

    pressButton(settingsMessages.requirements.rule.deselect);

    expect(chosenRuleTag(app)).toBe(0);
    expect(app.store.get(gameStatusAtom).core.boardCount).toBe(boards);
  });

  test("閉じると、何も変わらない", () => {
    const app = openBlocked();
    const before = app.store.get(gameStatusAtom);

    pressButton(settingsMessages.requirements.cancel);

    expect(app.store.get(gameStatusAtom)).toEqual(before);
  });
});

describe("色の持ち主", () => {
  test("色の持ち主の選択肢を変えると、その色の持ち主がチームに変わる", () => {
    const app = openApp();
    openSettings();
    const owners = settings().getAllByRole("combobox", { name: settingsMessages.markers.owner });
    const before = app.store.get(gameStatusAtom).core.palette.map(({ owner }) => owner);

    fireEvent.change(owners[1]!, { target: { value: "2" } });

    expect(app.store.get(gameStatusAtom).core.palette.map(({ owner }) => owner)).toEqual([
      before[0],
      2,
      before[2],
    ]);
    expect((owners[1] as HTMLSelectElement).value).toBe("2");
  });

  test("色の持ち主を変えると、元に戻すで前の持ち主に戻る", () => {
    const app = openApp();
    const before = app.store.get(gameStatusAtom).core.palette[0]!.owner;
    openSettings();
    fireEvent.change(
      settings().getAllByRole("combobox", { name: settingsMessages.markers.owner })[0]!,
      {
        target: { value: String(before + 1) },
      },
    );
    closeSettings();

    pressButton(headerMessages.undo);

    expect(app.store.get(gameStatusAtom).core.palette[0]?.owner).toBe(before);
  });
});

describe("塗りの色の削除", () => {
  test("色が 2 つ以上あるときだけ、色ごとの削除を出す", () => {
    const app = openApp();
    openSettings();
    const removes = () => settings().queryAllByRole("button", { name: commonMessages.remove });
    const colorCount = app.store.get(gameStatusAtom).core.palette.length;

    expect(removes()).toHaveLength(colorCount);

    for (let left = colorCount; left > 1; left -= 1) fireEvent.click(removes()[0]!);

    expect(removes()).toHaveLength(0);
  });
});

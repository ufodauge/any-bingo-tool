// @vitest-environment jsdom
import { act, fireEvent, within } from "@testing-library/react";
import { afterEach, describe, expect, test } from "vite-plus/test";

import {
  clickOn,
  isPressed,
  openApp,
  paletteIndexOf,
  pressButton,
  stubBrowserBetweenTests,
  type RenderedApp,
} from "#/app/__tests__/domSupport.tsx";
import { activeToolSelectionAtom } from "#/app/activeTool.ts";
import { builtinRegistry } from "#/app/registry.ts";
import { chooseRuleAtom } from "#/app/rule.ts";
import { startGuideHotkeys } from "#/features/guideHotkeys.ts";

stubBrowserBetweenTests();

const OTHELLO_TAG = builtinRegistry.pluginById("rule-othello")!.tag!;

let stopHotkeys: () => void = () => {};

afterEach(() => stopHotkeys());

const openOthello = (): RenderedApp => {
  const app = openApp((status) => ({
    ...status,
    core: { ...status.core, boardSize: 7, boardCount: 1, ruleTag: OTHELLO_TAG },
  }));
  stopHotkeys = startGuideHotkeys(app.store);
  return app;
};

const bandOf = (): HTMLElement => within(document.body).getByRole("list", { name: "進め方" });

const currentStepLabels = (): string[] =>
  Array.from(bandOf().querySelectorAll("[aria-current=step] [role=img]"), (mark) =>
    mark.getAttribute("aria-label")!,
  );

const marksOf = (tile: HTMLElement): string[] => (tile.dataset.marks ?? "").split(" ");

describe("ルールの段の帯", () => {
  test("オセロ風を選ぶと、盤面の上に帯が出て、勝者を選ぶ段が今の段になる", () => {
    openOthello();
    expect(bandOf().querySelectorAll("li")).toHaveLength(6);
    expect(currentStepLabels()).toEqual(["勝者を選ぶ"]);
  });

  test("勝者を待っている間は、盤面のマスが idle で弱まる", () => {
    const app = openOthello();
    expect(marksOf(app.tile(0, 24))).toContain("idle");
  });

  test("勝者を選ぶと、置く段が今の段になり、置けるマスに candidate が付く", () => {
    const app = openOthello();
    pressButton("チーム 1 の勝ち");
    expect(currentStepLabels()).toEqual(["チーム 1 が置く"]);
    expect(marksOf(app.tile(0, 24))).toContain("candidate");
    expect(marksOf(app.tile(0, 24))).not.toContain("idle");
  });
});

describe("置く道具の自動の切り替え", () => {
  test("道具を選ばなくても、ルールの置く道具でマスが下書きになる", () => {
    const app = openOthello();
    pressButton("チーム 1 の勝ち");
    clickOn(app.tile(0, 24));
    expect(marksOf(app.tile(0, 24))).toContain("draft");
    expect(app.tile(0, 24).hasAttribute("data-preview")).toBe(true);
  });

  test("利用者がペイントを選ぶと、そちらが優先され、マスは下書きにならず塗られる", () => {
    const app = openOthello();
    pressButton("チーム 1 の勝ち");
    pressButton("ペイント");
    pressButton("色 2");
    clickOn(app.tile(0, 24));
    expect(paletteIndexOf(app.tile(0, 24))).toBe(2);
    expect(marksOf(app.tile(0, 24))).not.toContain("draft");
  });

  test("ルールの選択が変わると、利用者の道具の選択が消える", () => {
    const app = openOthello();
    pressButton("ペイント");
    expect(isPressed("ペイント")).toBe(true);
    act(() => app.store.set(chooseRuleAtom, 0));
    expect(app.store.get(activeToolSelectionAtom)).toBeUndefined();
    expect(isPressed("ペイント")).toBe(false);
  });
});

describe("Enter での確定", () => {
  const draftOneTile = (app: RenderedApp): void => {
    pressButton("チーム 1 の勝ち");
    clickOn(app.tile(0, 24));
  };

  test("Enter を押すと、帯の確定ボタンと同じく下書きが確定して塗られる", () => {
    const app = openOthello();
    draftOneTile(app);
    fireEvent.keyDown(document.body, { key: "Enter" });
    expect(marksOf(app.tile(0, 24))).not.toContain("draft");
    expect(currentStepLabels()).toEqual(["チーム 2 が置く"]);
  });

  test("ボタンにフォーカスがあるときの Enter は、帯のキーとしては扱わない", () => {
    const app = openOthello();
    draftOneTile(app);
    fireEvent.keyDown(within(document.body).getByRole("button", { name: "確定" }), {
      key: "Enter",
    });
    expect(marksOf(app.tile(0, 24))).toContain("draft");
  });
});
